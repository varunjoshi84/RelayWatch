import { useEffect, useState } from 'react';
import { fetchAnalyticsSummary } from '../api/monitoringApi';
import PageHeader from '../components/layout/PageHeader';
import HorizontalBarList from '../components/common/HorizontalBarList';
import HourlyBarChart from '../components/common/HourlyBarChart';

export default function AnalyticsPage({ refreshTick }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    fetchAnalyticsSummary().then(setData);
  }, [refreshTick]);

  if (!data) return <p className="page-subtitle">Loading analytics...</p>;

  const successItems = data.successRates.map((item) => ({
    label: item.path,
    displayValue: `${item.rate}%`,
    percent: item.rate,
  }));

  const maxReasonCount = Math.max(1, ...data.failureReasons.map((r) => r.count));
  const failureItems = data.failureReasons.map((item) => ({
    label: item.reason,
    displayValue: item.count.toLocaleString(),
    percent: Math.round((item.count / maxReasonCount) * 100),
  }));

  return (
    <div>
      <PageHeader
        title="Analytics"
        subtitle={`${data.deliveryRate}% delivered in the last 24 hours`}
      />

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <HorizontalBarList title="Success rate by endpoint" items={successItems} />
        <HorizontalBarList
          title={`Why ${data.totalDead.toLocaleString()} events died`}
          items={failureItems}
        />
      </div>

      <HourlyBarChart buckets={data.hourly} />
    </div>
  );
}
