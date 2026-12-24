import { useEffect, useState } from 'react';
import { fetchWorkersAndQueue } from '../api/monitoringApi';
import PageHeader from '../components/layout/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import HourlyBarChart from '../components/common/HourlyBarChart';
import KeyValueCard from '../components/common/KeyValueCard';

export default function WorkersPage({ refreshTick }) {
  const [data, setData] = useState({ workers: [], queue: {}, hourly: [] });

  useEffect(() => {
    fetchWorkersAndQueue().then(setData);
  }, [refreshTick]);

  const onlineWorkers = data.workers.filter((w) => w.status === 'online');
  const totalRate = onlineWorkers.reduce((sum, w) => sum + (w.eventsPerMinute || 0), 0);

  const queueRows = [
    { label: 'Waiting', value: (data.queue.waiting || 0).toLocaleString() },
    { label: 'Delayed for retry', value: (data.queue.delayed || 0).toLocaleString() },
    { label: 'Active now', value: (data.queue.active || 0).toLocaleString() },
    { label: 'Outbox not yet published', value: (data.queue.outboxPending || 0).toLocaleString() },
  ];

  return (
    <div>
      <PageHeader
        title="Workers"
        subtitle={`${onlineWorkers.length} of ${data.workers.length} online, ${totalRate} events per minute`}
      />

      <div className="data-table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Worker</th>
              <th>Status</th>
              <th>Events per minute</th>
              <th>Delivered, 24h</th>
              <th>Concurrency</th>
            </tr>
          </thead>
          <tbody>
            {data.workers.map((w) => (
              <tr key={w.workerId}>
                <td>{w.workerId}</td>
                <td>
                  <StatusBadge status={w.status} />
                </td>
                <td className="tabular">{w.eventsPerMinute || 0}</td>
                <td className="tabular">{(w.jobsFinished24h || 0).toLocaleString()}</td>
                <td className="tabular">{w.concurrency || 10}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid-2">
        <HourlyBarChart buckets={data.hourly} />
        <KeyValueCard title="Queue" rows={queueRows} />
      </div>
    </div>
  );
}
