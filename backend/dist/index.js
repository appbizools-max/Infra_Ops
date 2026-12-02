"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const admin = __importStar(require("firebase-admin"));
const initDb_1 = require("./config/initDb");
// Modular Route Handlers
const auth_routes_1 = __importDefault(require("./routes/auth/auth.routes"));
const registration_routes_1 = __importDefault(require("./routes/registration/registration.routes"));
const profile_routes_1 = __importDefault(require("./routes/profile/profile.routes"));
const admin_routes_1 = __importDefault(require("./routes/admin/admin.routes"));
const team_routes_1 = __importDefault(require("./routes/team/team.routes"));
const hr_routes_1 = __importDefault(require("./routes/hr/hr.routes"));
const finance_routes_1 = __importDefault(require("./routes/finance/finance.routes"));
const project_routes_1 = __importDefault(require("./routes/project/project.routes"));
const worksite_routes_1 = __importDefault(require("./routes/worksite/worksite.routes"));
const workorder_routes_1 = __importDefault(require("./routes/workorder/workorder.routes"));
const vehicleMaster_routes_1 = __importDefault(require("./routes/fleet/vehicleMaster.routes"));
const vehicleAssignment_routes_1 = __importDefault(require("./routes/fleet/vehicleAssignment.routes"));
const fleetOperations_routes_1 = __importDefault(require("./routes/fleet/fleetOperations.routes"));
const temporaryVehicles_routes_1 = __importDefault(require("./routes/fleet/temporaryVehicles.routes"));
const stockyard_routes_1 = __importDefault(require("./routes/stockyard/stockyard.routes"));
const operationsCorridors_routes_1 = __importDefault(require("./routes/operations-corridors/operationsCorridors.routes"));
const dispatchWaybills_routes_1 = __importDefault(require("./routes/dispatch-waybills/dispatchWaybills.routes"));
const operations_routes_1 = __importDefault(require("./routes/operations/operations.routes"));
const divisions_routes_1 = __importDefault(require("./routes/divisions/divisions.routes"));
const departments_routes_1 = __importDefault(require("./routes/departments/departments.routes"));
const roles_routes_1 = __importDefault(require("./routes/roles/roles.routes"));
dotenv_1.default.config();
// Initialize Firebase Admin (Requires GOOGLE_APPLICATION_CREDENTIALS or serviceAccountKey.json)
try {
    const localKeyPath = path_1.default.join(process.cwd(), 'serviceAccountKey.json');
    const fallbackKeyPath = path_1.default.join(__dirname, '../serviceAccountKey.json');
    const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS ||
        (fs_1.default.existsSync(localKeyPath) ? localKeyPath : fallbackKeyPath);
    if (fs_1.default.existsSync(serviceAccountPath)) {
        const serviceAccount = JSON.parse(fs_1.default.readFileSync(serviceAccountPath, 'utf8'));
        admin.initializeApp({
            credential: admin.credential.cert(serviceAccount)
        });
        console.log('✅ Firebase Admin initialized with service account key.');
    }
    else {
        admin.initializeApp();
        console.log('⚠️ GOOGLE_APPLICATION_CREDENTIALS or serviceAccountKey.json not found. Custom token generation (Email Login) will fail unless running on GCP.');
    }
}
catch (e) {
    console.log('Firebase Admin init skipped or failed:', e.message);
}
const app = (0, express_1.default)();
const port = process.env.PORT || 5000;
// Enable CORS for all incoming requests (Web & Mobile app access)
app.use((0, cors_1.default)({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin']
}));
// Body parsing with 50MB payload limits for blueprints and image attachments
app.use(express_1.default.json({ limit: '50mb' }));
app.use(express_1.default.urlencoded({ limit: '50mb', extended: true }));
// Request logging middleware
app.use((req, res, next) => {
    if (!req.path.includes('/stats') && !req.path.includes('/status')) {
        console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    }
    next();
});
// ====================================================================
// 🚀 MOUNT MODULAR API ROUTERS
// ====================================================================
// Authentication & Identity
app.use(auth_routes_1.default);
// Registration & Onboarding
app.use(registration_routes_1.default);
// Tenant Profile & Settings
app.use(profile_routes_1.default);
// Super Admin & Platform Operations
app.use(admin_routes_1.default);
// Organization Structure (Divisions, Departments, Roles)
app.use(divisions_routes_1.default);
app.use(departments_routes_1.default);
app.use(roles_routes_1.default);
// Workforce Management (Team & HR Attendance)
app.use(team_routes_1.default);
app.use(hr_routes_1.default);
// Project Delivery & Work Execution
app.use(project_routes_1.default);
app.use(worksite_routes_1.default);
app.use(workorder_routes_1.default);
// Fleet, Machinery & Logistics
app.use(vehicleMaster_routes_1.default);
app.use(vehicleAssignment_routes_1.default);
app.use(fleetOperations_routes_1.default);
app.use(temporaryVehicles_routes_1.default);
// Stockyards & Materials Management
app.use(stockyard_routes_1.default);
// Corridor Infrastructure & Waybills
app.use(operationsCorridors_routes_1.default);
app.use(dispatchWaybills_routes_1.default);
app.use(operations_routes_1.default);
// Finance, Ledgers, Cash & Invoicing
app.use(finance_routes_1.default);
// ====================================================================
// 🏁 SERVER STARTUP & DATABASE INITIALIZATION
// ====================================================================
app.listen(Number(port), '0.0.0.0', async () => {
    console.log(`
====================================================================
 🚀 INFRAOPS360 BACKEND API SERVER IS ONLINE
====================================================================
 📍 Local API:    http://localhost:${port}
 🌐 Network API:  http://0.0.0.0:${port}
 🛢️ Database:     PostgreSQL (Pool Connected)
 🛡️ Environment:  Development / Multi-Tenant Sandbox
====================================================================
`);
    // Initialize DB tables, migrations & indexes
    await (0, initDb_1.initDb)();
});
exports.default = app;
