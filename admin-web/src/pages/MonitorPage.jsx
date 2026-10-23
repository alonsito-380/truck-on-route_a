import { MapView } from '../components/map/MapView';

// Base map for the Foundational checkpoint. US2 (T093) adds the live trucks, the legend and the
// side list.
export default function MonitorPage() {
  return (
    <section className="flex h-full flex-col gap-4" aria-labelledby="monitor-title">
      <h1 id="monitor-title" className="text-2xl font-bold">
        Monitoreo
      </h1>
      <div className="min-h-[600px] flex-1 overflow-hidden rounded-card bg-surface">
        <MapView />
      </div>
    </section>
  );
}
