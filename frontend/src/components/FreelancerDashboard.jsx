import { useMemo, useState } from 'react';
import { ArrowUpRight, Check, CheckCircle2, Clock, FolderKanban, HelpCircle, Pencil, Search, Trash2, X } from 'lucide-react';
import { EmptyProjectsIllustration } from './BrandGraphics';

export default function FreelancerDashboard({
  sessions = [],
  activeId,
  onSelectSession,
  onDeleteSession,
  onNewBrief,
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [customTitles, setCustomTitles] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('briefready_custom_titles') || '{}');
    } catch {
      return {};
    }
  });

  const getProjectTitle = (item) =>
    customTitles[item.id] || item.title || item.project_title || 'Untitled Project';

  const saveCustomTitle = (id) => {
    const trimmed = editTitle.trim();
    if (trimmed) {
      const next = { ...customTitles, [id]: trimmed };
      setCustomTitles(next);
      try {
        localStorage.setItem('briefready_custom_titles', JSON.stringify(next));
      } catch {
        // ignore
      }
    }
    setEditingId(null);
  };

  const stats = useMemo(() => {
    const total = sessions.length;
    const awaiting = sessions.filter((s) => (s.unclear_count || 0) + (s.missing_count || 0) > 0).length;
    const ready = sessions.filter((s) => (s.unclear_count || 0) + (s.missing_count || 0) === 0 && (s.confirmed_count || 0) > 0).length;
    return { total, awaiting, ready };
  }, [sessions]);

  const filtered = useMemo(() => {
    return sessions
      .filter((s) => {
        const title = getProjectTitle(s).toLowerCase();
        if (query && !title.includes(query.toLowerCase())) return false;
        const needsClarification = (s.unclear_count || 0) + (s.missing_count || 0) > 0;
        if (statusFilter === 'CLARIFICATION' && !needsClarification) return false;
        if (statusFilter === 'READY' && needsClarification) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') return new Date(b.created_at) - new Date(a.created_at);
        if (sortBy === 'oldest') return new Date(a.created_at) - new Date(b.created_at);
        return getProjectTitle(a).localeCompare(getProjectTitle(b));
      });
  }, [sessions, query, statusFilter, sortBy]);

  return (
    <section id="dashboard" className="no-print glass-panel rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-[#252B37] flex items-center gap-2">
            <FolderKanban className="h-4 w-4 text-cyan-400" />
            Project Dashboard
          </h2>
          <p className="text-xs text-[#5e636b] mt-0.5">
            Live overview of your saved scoping briefs and clarification status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[#5e636b] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects..."
              className="glass-input rounded-lg pl-8 pr-3 py-1.5 text-xs w-44 sm:w-52"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="glass-input rounded-lg px-2.5 py-1.5 text-xs"
            aria-label="Filter projects by status"
          >
            <option value="ALL">All Statuses</option>
            <option value="CLARIFICATION">Awaiting Clarification</option>
            <option value="READY">Brief Ready</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="glass-input rounded-lg px-2.5 py-1.5 text-xs"
            aria-label="Sort projects"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="title">Name (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Real Stats Row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#BEAF92]/45 bg-[#F3EFE8]/90 p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#5e636b]">Total Projects</p>
          <p className="mt-1 text-2xl font-bold text-[#252B37]">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.06] p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-amber-700/90 flex items-center gap-1">
            <HelpCircle className="h-3 w-3" /> Awaiting Clarification
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-800">{stats.awaiting}</p>
        </div>
        <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.06] p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-700/90 flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3" /> Brief Ready
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-800">{stats.ready}</p>
        </div>
      </div>

      {/* Projects Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#BEAF92]/45 bg-[#F3EFE8]/90 p-8 text-center">
          <EmptyProjectsIllustration />
          <p className="mt-3 text-sm font-semibold text-[#252B37]">
            {sessions.length === 0 ? 'No saved projects yet' : 'No matching projects found'}
          </p>
          <p className="mt-1 text-xs text-[#5e636b]">
            {sessions.length === 0
              ? 'Paste a client request below to create your first evidence-backed project brief.'
              : 'Try adjusting your search or status filter.'}
          </p>
          {sessions.length === 0 && (
            <button type="button" onClick={onNewBrief} className="btn-primary mt-4 !py-2 !px-4 text-xs">
              Start a New Brief
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.slice(0, 6).map((item) => {
            const isActive = item.id === activeId;
            const needsClarification = (item.unclear_count || 0) + (item.missing_count || 0) > 0;
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-4 transition-all ${
                  isActive
                    ? 'border-cyan-400/50 bg-cyan-500/10'
                    : 'border-[#BEAF92]/45 bg-[#F3EFE8]/90 hover:border-[#BEAF92]/45'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  {editingId === item.id ? (
                    <div className="flex items-center gap-1 flex-1">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && saveCustomTitle(item.id)}
                        autoFocus
                        className="glass-input rounded-lg px-2 py-1 text-xs w-full"
                      />
                      <button
                        type="button"
                        onClick={() => saveCustomTitle(item.id)}
                        className="rounded-lg p-1 text-emerald-400 hover:bg-emerald-500/15"
                        aria-label="Save project name"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg p-1 text-[#5e636b] hover:bg-[#EDE7DC]/80"
                        aria-label="Cancel rename"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectSession(item.id)}
                      className="text-left flex-1 group"
                    >
                      <p className="text-sm font-semibold text-[#252B37] group-hover:text-[#8C7A5B] transition-colors line-clamp-1">
                        {getProjectTitle(item)}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#5e636b]">
                        <Clock className="h-3 w-3" />
                        {new Date(item.created_at).toLocaleDateString()}
                      </p>
                    </button>
                  )}

                  {editingId !== item.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(item.id);
                        setEditTitle(getProjectTitle(item));
                      }}
                      aria-label="Rename project"
                      className="rounded-lg p-1.5 text-[#5e636b] hover:bg-[#EDE7DC]/80 hover:text-[#8C7A5B] transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteSession(item.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded bg-rose-500/20 px-2 py-1 text-[10px] font-semibold text-rose-700 hover:bg-rose-500/30"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded bg-[#EDE7DC]/80 px-2 py-1 text-[10px] text-[#3f4652]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      aria-label={`Delete ${item.project_title || 'project'}`}
                      className="rounded-lg p-1.5 text-[#5e636b] hover:bg-rose-500/15 hover:text-rose-700 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#BEAF92]/45 pt-2.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      needsClarification
                        ? 'bg-amber-500/15 text-amber-700 border border-amber-400/25'
                        : 'bg-emerald-500/15 text-emerald-700 border border-emerald-400/25'
                    }`}
                  >
                    {needsClarification ? 'Needs Clarification' : 'Ready'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectSession(item.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#8C7A5B] hover:text-[#6e5f45]"
                  >
                    <span>Open</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
