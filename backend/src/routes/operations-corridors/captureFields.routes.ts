import { Router } from 'express';
import { pool } from '../../config/db';
import { getTenantIdForUser, checkIsAdminOrHR } from '../../utils/tenantAuth';

const router = Router();

const sanitizeKey = (prefix: string, label: string) =>
  prefix + label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') + '_' + Date.now().toString(36);

let builtInSeeded = false;
async function ensureCaptureFieldsReady() {
  if (builtInSeeded) return;
  try {
    const countRes = await pool.query(
      `SELECT COUNT(*) AS cnt FROM corridor_capture_fields WHERE created_by = 'SYSTEM_DEFAULT'`
    );
    if (parseInt(countRes.rows[0]?.cnt || '0', 10) === 0) {
      const defaults = [
        ['vehicle_driver', 'Road', 'Both', 'captureVehicleNo', 'Vehicle Number', 'mixed', 'e.g. KA-01-AB-1234', true],
        ['vehicle_driver', 'Road', 'Both', 'captureVehicleCount', 'No. of Vehicles', 'number', 'e.g. 2', false],
        ['vehicle_driver', 'Road', 'Both', 'prohibitTemporaryVehicles', 'Allow Temporary Vehicles', 'boolean', null, false],
        ['vehicle_driver', 'Road', 'Both', 'requireHeavyEquipment', 'Required Heavy Equipment (Crane / Hydra)', 'boolean', null, false],
        ['vehicle_driver', 'Road', 'Both', 'captureDriverDetails', 'Driver Name & Phone', 'mixed', 'Driver name and mobile', true],
        ['vehicle_driver', 'Road', 'Both', 'captureSpeedometer', 'Speedometer / Odometer', 'number', 'e.g. 45210', false],
        ['weight_dimensions', 'Road', 'Both', 'captureWeighbridgeWeights', 'Weighbridge (Gross & Tare)', 'number', 'Weight in MT / Kg', true],
        ['weight_dimensions', 'Road', 'Both', 'captureDimensions', 'Dimensions (L × W × H)', 'mixed', 'e.g. 12 x 2.5 x 2.5', false],
        ['weight_dimensions', 'Road', 'Both', 'captureEwayBill', 'E-Way Bill No. & Date', 'mixed', '12-digit E-Way Bill No.', true],
        ['timestamps', 'Road', 'Inward', 'recordGateInTime', 'Gate-In Time', 'date', null, true],
        ['timestamps', 'Road', 'Outward', 'recordGateOutTime', 'Gate-Out Time', 'date', null, true],
        ['timestamps', 'Road', 'Both', 'recordTurnaroundTime', 'Turnaround Time (TAT)', 'number', 'Duration in mins/hrs', false],
        ['rakes_wagons', 'Rail', 'Both', 'captureRakeDetails', 'Rake Numbers & Count', 'mixed', 'Rake ID / Number', true],
        ['rakes_wagons', 'Rail', 'Both', 'captureWagonNumbers', 'Wagon Numbers & Count', 'mixed', 'Wagon IDs', false],
        ['rakes_wagons', 'Rail', 'Both', 'captureRailReceipt', 'Railway Receipt (RR) No.', 'mixed', 'RR Number & Date', true],
        ['siding_weighbridge', 'Rail', 'Both', 'captureWeighbridgeWeights', 'Rail Weighbridge Weight', 'number', 'Weight in MT', true],
        ['siding_weighbridge', 'Rail', 'Both', 'captureEwayBill', 'Waybill / RR Document', 'mixed', 'Document ref', false],
        ['siding_timestamps', 'Rail', 'Inward', 'recordGateInTime', 'Placement Time', 'date', null, true],
        ['siding_timestamps', 'Rail', 'Outward', 'recordGateOutTime', 'Release Time', 'date', null, true],
        ['siding_timestamps', 'Rail', 'Both', 'recordTurnaroundTime', 'Siding TAT / Demurrage Time', 'number', 'Duration in hrs', false],
        ['labour_helpers', 'Both', 'Both', 'captureLabourCount', 'Labour Count', 'number', 'e.g. 8', false],
        ['labour_helpers', 'Both', 'Both', 'captureHelpersCount', 'Helpers Count', 'number', 'e.g. 4', false],
        ['labour_helpers', 'Both', 'Both', 'captureHelperGangDetails', 'Labour & Helper Info', 'mixed', 'Supervisor / Gang details', false]
      ] as const;

      for (const [sec, mode, op, key, label, cType, ph, defChk] of defaults) {
        const exists = await pool.query(
          `SELECT id FROM corridor_capture_fields WHERE scope = 'GLOBAL' AND section_key = $1 AND field_key = $2`,
          [sec, key]
        );
        if (exists.rows.length === 0) {
          await pool.query(
            `INSERT INTO corridor_capture_fields
             (tenant_id, scope, section_key, transport_mode, operation_type, field_key, field_label, capture_type, placeholder, allow_symbols, is_default_checked, is_hidden, created_by)
             VALUES (NULL, 'GLOBAL', $1, $2, $3, $4, $5, $6, $7, $8, $9, false, 'SYSTEM_DEFAULT')`,
            [sec, mode, op, key, label, cType, ph, cType === 'mixed', defChk]
          );
        }
      }
    }
    builtInSeeded = true;
  } catch (e) {
    console.warn('[ensureCaptureFieldsReady] Notice:', (e as any)?.message);
  }
}

// ====================================================================
// TENANT CAPTURE FIELDS (Returns Global Defaults + Company-Scoped)
// ====================================================================

router.get('/api/tenant/capture-fields', async (req, res) => {
  const userUid = String(req.query.userUid || '');
  const includeHidden = String(req.query.includeHidden || '') === 'true';
  try {
    await ensureCaptureFieldsReady();
    let tenantId: number | string | null = null;
    if (userUid) {
      tenantId = await getTenantIdForUser(userUid);
    }

    const query = tenantId
      ? `SELECT f.*,
                COALESCE(v.is_hidden, f.is_hidden, false) AS effective_hidden,
                COALESCE(v.is_default_checked, f.is_default_checked, false) AS effective_default
         FROM corridor_capture_fields f
         LEFT JOIN tenant_capture_field_visibility v
           ON v.field_id = f.id AND v.tenant_id = $1
         WHERE f.is_active = true
           AND (f.scope = 'GLOBAL' OR (f.scope = 'TENANT' AND f.tenant_id = $1))
           ${includeHidden ? '' : 'AND COALESCE(v.is_hidden, f.is_hidden, false) = false'}
         ORDER BY f.scope ASC, f.section_key ASC, f.id ASC`
      : `SELECT f.*,
                COALESCE(f.is_hidden, false) AS effective_hidden,
                COALESCE(f.is_default_checked, false) AS effective_default
         FROM corridor_capture_fields f
         WHERE f.is_active = true AND f.scope = 'GLOBAL'
           ${includeHidden ? '' : 'AND COALESCE(f.is_hidden, false) = false'}
         ORDER BY f.section_key ASC, f.id ASC`;

    const result = await pool.query(query, tenantId ? [String(tenantId)] : []);
    res.json(result.rows);
  } catch (err: any) {
    console.error('[GET /api/tenant/capture-fields] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/api/tenant/capture-fields', async (req, res) => {
  const {
    userUid,
    section_key,
    transport_mode,
    operation_type,
    field_label,
    capture_type,
    placeholder,
    allow_symbols,
    is_default_checked
  } = req.body;

  if (!userUid || !field_label?.trim() || !section_key) {
    return res.status(400).json({ error: 'userUid, section_key, and field_label are required' });
  }

  try {
    const { tenantId } = await checkIsAdminOrHR(userUid);
    if (!tenantId) {
      return res.status(404).json({ error: 'Tenant identity not found' });
    }

    const dupCheck = await pool.query(
      `SELECT id FROM corridor_capture_fields
       WHERE is_active = true AND section_key = $1 AND LOWER(field_label) = LOWER($2)
       AND (scope = 'GLOBAL' OR (scope = 'TENANT' AND tenant_id = $3))`,
      [section_key, field_label.trim(), String(tenantId)]
    );
    if (dupCheck.rows.length > 0) {
      return res.status(409).json({ error: `Field "${field_label.trim()}" already exists in this section` });
    }

    const fieldKey = sanitizeKey('cf_', field_label);
    const insertRes = await pool.query(
      `INSERT INTO corridor_capture_fields
       (tenant_id, scope, section_key, transport_mode, operation_type, field_key, field_label, capture_type, placeholder, allow_symbols, is_default_checked, created_by)
       VALUES ($1, 'TENANT', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *, COALESCE(is_hidden, false) AS effective_hidden, COALESCE(is_default_checked, false) AS effective_default`,
      [
        String(tenantId),
        section_key,
        transport_mode || 'Both',
        operation_type || 'Both',
        fieldKey,
        field_label.trim(),
        capture_type || 'mixed',
        placeholder ? placeholder.trim() : null,
        allow_symbols !== undefined ? Boolean(allow_symbols) : true,
        Boolean(is_default_checked),
        userUid
      ]
    );

    res.status(201).json(insertRes.rows[0]);
  } catch (err: any) {
    console.error('[POST /api/tenant/capture-fields] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/api/tenant/capture-fields/:id', async (req, res) => {
  const { id } = req.params;
  const {
    userUid,
    section_key,
    transport_mode,
    operation_type,
    field_label,
    capture_type,
    placeholder,
    allow_symbols,
    is_default_checked
  } = req.body;

  if (!userUid || !field_label?.trim()) {
    return res.status(400).json({ error: 'userUid and field_label are required' });
  }

  try {
    const { tenantId } = await checkIsAdminOrHR(userUid);
    if (!tenantId) {
      return res.status(404).json({ error: 'Tenant identity not found' });
    }

    const existing = await pool.query('SELECT * FROM corridor_capture_fields WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Capture field not found' });
    }
    if (existing.rows[0].scope === 'GLOBAL' || String(existing.rows[0].tenant_id) !== String(tenantId)) {
      return res.status(403).json({ error: 'You can only edit fields created within your own company scope' });
    }

    const updateRes = await pool.query(
      `UPDATE corridor_capture_fields
       SET section_key = COALESCE($1, section_key),
           transport_mode = COALESCE($2, transport_mode),
           operation_type = COALESCE($3, operation_type),
           field_label = $4,
           capture_type = COALESCE($5, capture_type),
           placeholder = $6,
           allow_symbols = COALESCE($7, allow_symbols),
           is_default_checked = COALESCE($8, is_default_checked)
       WHERE id = $9 AND tenant_id = $10 AND scope = 'TENANT'
       RETURNING *`,
      [
        section_key || null,
        transport_mode || null,
        operation_type || null,
        field_label.trim(),
        capture_type || null,
        placeholder ? placeholder.trim() : null,
        allow_symbols !== undefined ? Boolean(allow_symbols) : null,
        is_default_checked !== undefined ? Boolean(is_default_checked) : null,
        id,
        String(tenantId)
      ]
    );

    res.json(updateRes.rows[0]);
  } catch (err: any) {
    console.error('[PUT /api/tenant/capture-fields/:id] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/api/tenant/capture-fields/:id', async (req, res) => {
  const { id } = req.params;
  const userUid = String(req.query.userUid || '');

  if (!userUid) {
    return res.status(400).json({ error: 'userUid is required' });
  }

  try {
    const { tenantId } = await checkIsAdminOrHR(userUid);
    if (!tenantId) {
      return res.status(404).json({ error: 'Tenant identity not found' });
    }

    const existing = await pool.query('SELECT * FROM corridor_capture_fields WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Capture field not found' });
    }
    if (existing.rows[0].scope === 'GLOBAL' || String(existing.rows[0].tenant_id) !== String(tenantId)) {
      return res.status(403).json({ error: 'Global platform fields cannot be deleted by a tenant' });
    }

    await pool.query('DELETE FROM corridor_capture_fields WHERE id = $1 AND tenant_id = $2', [id, String(tenantId)]);
    res.json({ success: true });
  } catch (err: any) {
    console.error('[DELETE /api/tenant/capture-fields/:id] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Toggle Hide / Show for ANY field within this Tenant's company scope
router.patch('/api/tenant/capture-fields/:id/visibility', async (req, res) => {
  const { id } = req.params;
  const { userUid, is_hidden } = req.body;

  if (!userUid || typeof is_hidden !== 'boolean') {
    return res.status(400).json({ error: 'userUid and boolean is_hidden are required' });
  }

  try {
    const { tenantId } = await checkIsAdminOrHR(userUid);
    if (!tenantId) {
      return res.status(404).json({ error: 'Tenant identity not found' });
    }

    const fieldCheck = await pool.query(
      `SELECT id FROM corridor_capture_fields
       WHERE id = $1 AND (scope = 'GLOBAL' OR (scope = 'TENANT' AND tenant_id = $2))`,
      [id, String(tenantId)]
    );
    if (fieldCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Capture field not found' });
    }

    await pool.query(
      `INSERT INTO tenant_capture_field_visibility (tenant_id, field_id, is_hidden, updated_at)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
       ON CONFLICT (tenant_id, field_id)
       DO UPDATE SET is_hidden = EXCLUDED.is_hidden, updated_at = CURRENT_TIMESTAMP`,
      [String(tenantId), id, is_hidden]
    );

    res.json({ success: true, fieldId: Number(id), is_hidden });
  } catch (err: any) {
    console.error('[PATCH /api/tenant/capture-fields/:id/visibility] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Toggle Default Checked for ANY field within this Tenant's company scope
router.patch('/api/tenant/capture-fields/:id/default', async (req, res) => {
  const { id } = req.params;
  const { userUid, is_default_checked } = req.body;

  if (!userUid || typeof is_default_checked !== 'boolean') {
    return res.status(400).json({ error: 'userUid and boolean is_default_checked are required' });
  }

  try {
    const { tenantId } = await checkIsAdminOrHR(userUid);
    if (!tenantId) {
      return res.status(404).json({ error: 'Tenant identity not found' });
    }

    const fieldCheck = await pool.query(
      `SELECT id, is_hidden FROM corridor_capture_fields
       WHERE id = $1 AND (scope = 'GLOBAL' OR (scope = 'TENANT' AND tenant_id = $2))`,
      [id, String(tenantId)]
    );
    if (fieldCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Capture field not found' });
    }

    await pool.query(
      `INSERT INTO tenant_capture_field_visibility (tenant_id, field_id, is_hidden, is_default_checked, updated_at)
       VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
       ON CONFLICT (tenant_id, field_id)
       DO UPDATE SET is_default_checked = EXCLUDED.is_default_checked, updated_at = CURRENT_TIMESTAMP`,
      [String(tenantId), id, Boolean(fieldCheck.rows[0].is_hidden), is_default_checked]
    );

    res.json({ success: true, fieldId: Number(id), is_default_checked });
  } catch (err: any) {
    console.error('[PATCH /api/tenant/capture-fields/:id/default] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ====================================================================
// CUSTOM ACCORDION SECTIONS (Tenant & SaaS Admin)
// ====================================================================

router.get('/api/tenant/capture-sections', async (req, res) => {
  const userUid = String(req.query.userUid || '');
  try {
    let tenantId: number | string | null = null;
    if (userUid) {
      tenantId = await getTenantIdForUser(userUid);
    }
    const query = tenantId
      ? `SELECT * FROM corridor_capture_sections
         WHERE scope = 'GLOBAL' OR (scope = 'TENANT' AND tenant_id = $1)
         ORDER BY sort_order ASC, id ASC`
      : `SELECT * FROM corridor_capture_sections WHERE scope = 'GLOBAL' ORDER BY sort_order ASC, id ASC`;
    const result = await pool.query(query, tenantId ? [String(tenantId)] : []);
    res.json(result.rows);
  } catch (err: any) {
    console.error('[GET /api/tenant/capture-sections] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/api/tenant/capture-sections', async (req, res) => {
  const { userUid, section_label, transport_mode, operation_type } = req.body;
  if (!userUid || !section_label?.trim()) {
    return res.status(400).json({ error: 'userUid and section_label are required' });
  }
  try {
    const { tenantId } = await checkIsAdminOrHR(userUid);
    if (!tenantId) {
      return res.status(404).json({ error: 'Tenant identity not found' });
    }
    const sectionKey = sanitizeKey('sec_', section_label);
    const insertRes = await pool.query(
      `INSERT INTO corridor_capture_sections
       (tenant_id, scope, section_key, section_label, transport_mode, operation_type)
       VALUES ($1, 'TENANT', $2, $3, $4, $5)
       RETURNING *`,
      [String(tenantId), sectionKey, section_label.trim(), transport_mode || 'Both', operation_type || 'Both']
    );
    res.status(201).json(insertRes.rows[0]);
  } catch (err: any) {
    console.error('[POST /api/tenant/capture-sections] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/api/tenant/capture-sections/:id', async (req, res) => {
  const { id } = req.params;
  const userUid = String(req.query.userUid || '');
  if (!userUid) return res.status(400).json({ error: 'userUid is required' });
  try {
    const { tenantId } = await checkIsAdminOrHR(userUid);
    if (!tenantId) return res.status(404).json({ error: 'Tenant identity not found' });
    await pool.query(
      `DELETE FROM corridor_capture_sections WHERE id = $1 AND tenant_id = $2 AND scope = 'TENANT'`,
      [id, String(tenantId)]
    );
    res.json({ success: true });
  } catch (err: any) {
    console.error('[DELETE /api/tenant/capture-sections/:id] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ====================================================================
// SAAS ADMIN CAPTURE FIELDS (Manage Global Defaults & All Tenant Fields)
// ====================================================================

router.get('/api/admin/capture-sections', async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT s.*, t.company_name
      FROM corridor_capture_sections s
      LEFT JOIN tenants t ON CAST(t.id AS VARCHAR) = s.tenant_id
      ORDER BY s.scope ASC, s.sort_order ASC, s.id ASC
    `);
    res.json(result.rows);
  } catch (err: any) {
    console.error('[GET /api/admin/capture-sections] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/api/admin/capture-sections', async (req, res) => {
  const { section_label, transport_mode, operation_type } = req.body;
  if (!section_label?.trim()) {
    return res.status(400).json({ error: 'section_label is required' });
  }
  try {
    const sectionKey = sanitizeKey('sec_', section_label);
    const insertRes = await pool.query(
      `INSERT INTO corridor_capture_sections
       (tenant_id, scope, section_key, section_label, transport_mode, operation_type)
       VALUES (NULL, 'GLOBAL', $1, $2, $3, $4)
       RETURNING *`,
      [sectionKey, section_label.trim(), transport_mode || 'Both', operation_type || 'Both']
    );
    res.status(201).json(insertRes.rows[0]);
  } catch (err: any) {
    console.error('[POST /api/admin/capture-sections] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/api/admin/capture-fields', async (_req, res) => {
  try {
    await ensureCaptureFieldsReady();
    const result = await pool.query(`
      SELECT f.*, t.company_name
      FROM corridor_capture_fields f
      LEFT JOIN tenants t ON CAST(t.id AS VARCHAR) = f.tenant_id
      WHERE f.is_active = true
      ORDER BY f.scope ASC, f.section_key ASC, f.id DESC
    `);
    res.json(result.rows);
  } catch (err: any) {
    console.error('[GET /api/admin/capture-fields] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/api/admin/capture-fields', async (req, res) => {
  const {
    section_key,
    transport_mode,
    operation_type,
    field_label,
    capture_type,
    placeholder,
    allow_symbols,
    is_default_checked
  } = req.body;

  if (!field_label?.trim() || !section_key) {
    return res.status(400).json({ error: 'section_key and field_label are required' });
  }

  try {
    const fieldKey = sanitizeKey('cf_', field_label);
    const insertRes = await pool.query(
      `INSERT INTO corridor_capture_fields
       (tenant_id, scope, section_key, transport_mode, operation_type, field_key, field_label, capture_type, placeholder, allow_symbols, is_default_checked, created_by)
       VALUES (NULL, 'GLOBAL', $1, $2, $3, $4, $5, $6, $7, $8, $9, 'SAAS_ADMIN')
       RETURNING *`,
      [
        section_key,
        transport_mode || 'Both',
        operation_type || 'Both',
        fieldKey,
        field_label.trim(),
        capture_type || 'mixed',
        placeholder ? placeholder.trim() : null,
        allow_symbols !== undefined ? Boolean(allow_symbols) : true,
        Boolean(is_default_checked)
      ]
    );

    res.status(201).json(insertRes.rows[0]);
  } catch (err: any) {
    console.error('[POST /api/admin/capture-fields] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/api/admin/capture-fields/:id', async (req, res) => {
  const { id } = req.params;
  const {
    section_key,
    transport_mode,
    operation_type,
    field_label,
    capture_type,
    placeholder,
    allow_symbols,
    is_default_checked
  } = req.body;

  if (!field_label?.trim()) {
    return res.status(400).json({ error: 'field_label is required' });
  }

  try {
    const updateRes = await pool.query(
      `UPDATE corridor_capture_fields
       SET section_key = COALESCE($1, section_key),
           transport_mode = COALESCE($2, transport_mode),
           operation_type = COALESCE($3, operation_type),
           field_label = $4,
           capture_type = COALESCE($5, capture_type),
           placeholder = $6,
           allow_symbols = COALESCE($7, allow_symbols),
           is_default_checked = COALESCE($8, is_default_checked)
       WHERE id = $9
       RETURNING *`,
      [
        section_key || null,
        transport_mode || null,
        operation_type || null,
        field_label.trim(),
        capture_type || null,
        placeholder ? placeholder.trim() : null,
        allow_symbols !== undefined ? Boolean(allow_symbols) : null,
        is_default_checked !== undefined ? Boolean(is_default_checked) : null,
        id
      ]
    );

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ error: 'Capture field not found' });
    }
    res.json(updateRes.rows[0]);
  } catch (err: any) {
    console.error('[PUT /api/admin/capture-fields/:id] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/api/admin/capture-fields/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const delRes = await pool.query('DELETE FROM corridor_capture_fields WHERE id = $1 RETURNING id', [id]);
    if (delRes.rows.length === 0) {
      return res.status(404).json({ error: 'Capture field not found' });
    }
    res.json({ success: true });
  } catch (err: any) {
    console.error('[DELETE /api/admin/capture-fields/:id] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Toggle Global Hide / Show for ANY field (SaaS Admin)
router.patch('/api/admin/capture-fields/:id/visibility', async (req, res) => {
  const { id } = req.params;
  const { is_hidden } = req.body;
  if (typeof is_hidden !== 'boolean') {
    return res.status(400).json({ error: 'boolean is_hidden is required' });
  }
  try {
    const upRes = await pool.query(
      'UPDATE corridor_capture_fields SET is_hidden = $1 WHERE id = $2 RETURNING *',
      [is_hidden, id]
    );
    if (upRes.rows.length === 0) {
      return res.status(404).json({ error: 'Capture field not found' });
    }
    res.json(upRes.rows[0]);
  } catch (err: any) {
    console.error('[PATCH /api/admin/capture-fields/:id/visibility] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Toggle Global Default Checked for ANY field (SaaS Admin)
router.patch('/api/admin/capture-fields/:id/default', async (req, res) => {
  const { id } = req.params;
  const { is_default_checked } = req.body;
  if (typeof is_default_checked !== 'boolean') {
    return res.status(400).json({ error: 'boolean is_default_checked is required' });
  }
  try {
    const upRes = await pool.query(
      'UPDATE corridor_capture_fields SET is_default_checked = $1 WHERE id = $2 RETURNING *',
      [is_default_checked, id]
    );
    if (upRes.rows.length === 0) {
      return res.status(404).json({ error: 'Capture field not found' });
    }
    res.json(upRes.rows[0]);
  } catch (err: any) {
    console.error('[PATCH /api/admin/capture-fields/:id/default] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
