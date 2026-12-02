import React, { useState, useEffect } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Search, Filter, Play, CheckCircle2, Clock, Users, MapPin, Calendar, Layers, Eye, Route, ArrowRight, Package } from 'lucide-react';

interface Project {
  id: string;
  name: string;
  location: string;
  locationBlock: string;
  customer: string;
  commodity: string;
  contractQuantity: string;
  contractQuantityUnit: string;
  contractStartDate: string;
  contractEndDate: string;
  otherData?: string;
  status: 'Active' | 'Completed' | 'Planning' | 'On Hold';
  is_pinned?: boolean;
  customFields?: Record<string, any>;
}

export default function ProjectsPage() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const fetchProjects = () => {
    if (currentUser) {
      const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const host = baseUrl.startsWith('http://localhost:3001') ? 'http://localhost:5000' : baseUrl;
      
      fetch(`${host}/api/tenant/projects/${currentUser.uid}`)
        .then(res => {
          if (res.ok) return res.json();
          throw new Error('Failed to fetch projects');
        })
        .then(data => {
          setProjects(data);
          setLoading(false);
        })
        .catch(err => {
          console.error(err);
          setLoading(false);
        });
    }
  };

  useEffect(() => {
    fetchProjects();
  }, [currentUser]);

  const filteredProjects = projects.filter(prj => {
    const matchesSearch = prj.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          prj.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          prj.locationBlock.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          prj.customer.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          prj.commodity.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (prj.contractQuantityUnit && prj.contractQuantityUnit.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = statusFilter === 'All' || 
                          (statusFilter === 'Active' && prj.status !== 'Completed') ||
                          (statusFilter === 'Completed' && prj.status === 'Completed');
    return matchesSearch && matchesStatus;
  });

  const counts = {
    all: projects.length,
    active: projects.filter(p => p.status !== 'Completed').length,
    completed: projects.filter(p => p.status === 'Completed').length,
  };

  return (
    <div className="space-y-6 relative">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 leading-tight">Projects Management</h1>
          <p className="text-xs text-slate-500 font-medium mt-1">Live operational projects generated automatically from work orders.</p>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard icon={Briefcase} label="Total Projects" value={counts.all} subtext="Operational trackers" color="text-slate-700 bg-slate-50 border-slate-200" />
        <MetricCard icon={Play} label="Active Projects" value={counts.active} subtext="In live operation" color="text-[#00705a] bg-emerald-50 border-emerald-200" />
        <MetricCard icon={CheckCircle2} label="Completed" value={counts.completed} subtext="Delivered contracts" color="text-blue-600 bg-blue-50 border-blue-200" />
      </div>

      {/* Controls Bar: Search & Status Tabs */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by project ID, title, client, commodity..."
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00705a]/20 focus:border-[#00705a] text-xs font-medium text-slate-800 placeholder-slate-400 shadow-2xs"
          />
        </div>

        {/* Status Segmented Tabs */}
        <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/60 text-xs font-semibold self-start md:self-auto">
          {[
            { id: 'All', label: 'All Projects', count: counts.all },
            { id: 'Active', label: 'Active', count: counts.active },
            { id: 'Completed', label: 'Completed', count: counts.completed }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs font-bold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>{tab.label}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                statusFilter === tab.id ? 'bg-[#00705a] text-white' : 'bg-slate-200 text-slate-600'
              }`}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Projects Table List */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden transition-all">
        {loading ? (
          <div className="py-24 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-slate-200 border-t-[#00705a]" />
            <p className="mt-3 text-xs text-slate-500 font-semibold tracking-tight">Loading projects...</p>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="py-24 text-center px-4">
            <div className="h-16 w-16 rounded-2xl bg-slate-50 text-slate-400 mx-auto flex items-center justify-center mb-3.5 border border-slate-100 shadow-2xs">
              <Briefcase size={30} className="text-slate-400" />
            </div>
            <h3 className="text-base font-bold text-slate-800 tracking-tight">No projects found</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1 leading-relaxed">
              {searchQuery || statusFilter !== 'All'
                ? 'Try adjusting your search query or status filter.'
                : 'Projects are created automatically when work orders are registered.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-500 font-semibold tracking-wider text-[11px] select-none">
                  <th className="py-4 px-5 w-[140px]">Project ID</th>
                  <th className="py-4 px-5">Project & Client</th>
                  <th className="py-4 px-5 w-[190px]">Commodity & Volume</th>
                  <th className="py-4 px-5 w-[190px]">Location & Route</th>
                  <th className="py-4 px-5 w-[130px]">Status</th>
                  <th className="py-4 px-5 text-right w-[110px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/90 bg-white">
                {filteredProjects.map((prj) => {
                  const isActive = prj.status !== 'Completed';
                  return (
                    <tr
                      key={prj.id}
                      className="hover:bg-slate-50/80 transition-colors group relative"
                    >
                      {/* Project ID */}
                      <td className="py-4 px-5 whitespace-nowrap align-middle">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-1.5 h-7 rounded-full shrink-0 ${
                              isActive ? 'bg-[#00705a]' : 'bg-blue-600'
                            }`}
                          />
                          <div>
                            <button
                              onClick={() => navigate(`/tenant/project-management/${prj.id}`)}
                              className="font-mono font-bold text-xs bg-slate-100/90 hover:bg-slate-200/90 text-slate-800 px-2.5 py-1 rounded-md border border-slate-200/90 transition-all hover:border-slate-300 inline-flex items-center gap-1 shadow-2xs cursor-pointer group-hover:border-[#00705a]/30"
                              title="Open Project Workspace"
                            >
                              {prj.id}
                            </button>
                            <div className="text-[11px] text-slate-400 mt-1 font-medium tabular-nums pl-0.5">
                              {prj.contractStartDate || 'Active'}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Project & Client */}
                      <td className="py-4 px-5 align-middle max-w-sm">
                        <div
                          onClick={() => navigate(`/tenant/project-management/${prj.id}`)}
                          className="font-semibold text-slate-900 hover:text-[#00705a] text-[13.5px] tracking-tight cursor-pointer transition-colors leading-snug line-clamp-1"
                          title={prj.name}
                        >
                          {prj.name}
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-[12px] text-slate-500">
                          <span className="font-medium text-slate-700 flex items-center gap-1">
                            <Users size={12} className="text-slate-400 shrink-0" />
                            <span className="truncate max-w-[150px]">{prj.customer || 'Direct Client'}</span>
                          </span>
                          {prj.locationBlock && (
                            <>
                              <span className="text-slate-300">•</span>
                              <span className="text-slate-500 truncate max-w-[120px] font-normal">
                                {prj.locationBlock}
                              </span>
                            </>
                          )}
                        </div>
                      </td>

                      {/* Commodity & Volume */}
                      <td className="py-4 px-5 whitespace-nowrap align-middle">
                        <div className="font-bold text-slate-800 flex items-center gap-1.5 text-[12.5px] tracking-tight">
                          <div className="w-5 h-5 rounded-md bg-amber-50 border border-amber-200/70 flex items-center justify-center shrink-0">
                            <Package size={12} className="text-amber-600" />
                          </div>
                          <span className="truncate max-w-[140px]">{prj.commodity || 'Aggregates'}</span>
                        </div>
                        {prj.contractQuantity ? (
                          <div className="text-[11.5px] text-slate-700 font-bold mt-1 tabular-nums flex items-center gap-1">
                            <span>{Number(prj.contractQuantity).toLocaleString('en-IN')}</span>
                            <span className="text-[10px] uppercase font-bold text-slate-400 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200/60">
                              {prj.contractQuantityUnit || 'MT'}
                            </span>
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-400 italic mt-1 font-medium">Open Volume</div>
                        )}
                      </td>

                      {/* Location & Route */}
                      <td className="py-4 px-5 whitespace-nowrap align-middle">
                        <div className="flex items-center gap-1.5 font-medium text-slate-700 text-xs">
                          <MapPin size={13} className="text-[#00705a] shrink-0" />
                          <span className="truncate max-w-[170px]" title={prj.location}>
                            {prj.location || 'Site Location'}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-5 whitespace-nowrap align-middle">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                            <span className="relative flex h-1.5 w-1.5">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-600"></span>
                            </span>
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/80">
                            <CheckCircle2 size={11} className="text-blue-600 shrink-0" />
                            Completed
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-5 text-right whitespace-nowrap align-middle">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <button
                            onClick={() => navigate(`/tenant/project-management/${prj.id}`)}
                            title="Open Project Workspace"
                            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all border border-transparent hover:border-blue-100 cursor-pointer shadow-2xs hover:shadow-xs"
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            onClick={() => navigate(`/tenant/project-management/${prj.id}?tab=corridor`)}
                            title="View Operations Corridor"
                            className="p-2 text-slate-400 hover:text-[#00705a] hover:bg-emerald-50 rounded-xl transition-all border border-transparent hover:border-emerald-100 cursor-pointer shadow-2xs hover:shadow-xs"
                          >
                            <Route size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function MetricCard({ icon: Icon, label, value, subtext, color }: any) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center space-x-3.5">
      <div className={`p-2.5 rounded-xl border ${color} shrink-0`}>
        <Icon size={20} />
      </div>
      <div>
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{label}</p>
        <p className="text-xl font-black text-slate-900 mt-0.5 leading-none">{value}</p>
        <p className="text-[11px] text-slate-400 font-medium mt-1">{subtext}</p>
      </div>
    </div>
  );
}
