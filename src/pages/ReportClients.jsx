// The Active / Inactive client list, opened from the Report page.
import React, { useLayoutEffect, useRef } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { DataState, InactiveClients } from '../components/ReportWidgets';
import { useReport } from '../lib/useReport';
import { usePersistentState } from '../lib/usePersistentState';

export default function ReportClients() {
  const { status } = useParams();
  // same choice of days as on the Report page
  const [days, setDays] = usePersistentState('Reports.inactiveDays', 30, { session: true });
  const { data, error, load } = useReport('client-activity', { days });

  // the page area keeps its scroll position between routes: start at the top
  const top = useRef(null);
  useLayoutEffect(() => {
    top.current?.scrollIntoView();
  }, [status]);

  if (status !== 'active' && status !== 'inactive') return <Navigate to="/report" replace />;
  const entry = data?.activity.find((a) => a.key === status);

  return (
    <div ref={top} data-no-export className="font-sans text-slate-900 min-h-screen bg-[#fafbfc] px-4 sm:px-8 pt-3 pb-8">
      <div className="max-w-[1400px] mx-auto space-y-4">
        <Link to="/report" className="inline-flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-800">
          <ArrowLeft size={16} /> Back to Reports
        </Link>
        {entry ? (
          <InactiveClients key={status} entry={entry} days={days} setDays={setDays} fullPage />
        ) : (
          <DataState error={error} retry={load} />
        )}
      </div>
    </div>
  );
}
