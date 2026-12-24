import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export default function HourlyBarChart({ title = 'Events per hour', buckets = [] }) {
  const safeBuckets =
    buckets.length > 0
      ? buckets
      : Array.from({ length: 24 }, (_, idx) => ({
          hour: `${String(idx).padStart(2, '0')}:00`,
          count: 0,
        }));

  return (
    <section className="card">
      <h2 className="card-title">{title}</h2>
      <div style={{ width: '100%', height: 190 }}>
        <ResponsiveContainer width="100%" height={190}>
          <BarChart data={safeBuckets} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid stroke="#e5e5e5" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="hour"
              tick={false}
              axisLine={{ stroke: '#d9d9d9' }}
              tickLine={false}
              height={8}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: '#666666' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(value) => [`${value} events`, 'Volume']}
              contentStyle={{
                border: '1.5px solid #000000',
                borderRadius: 6,
                fontSize: 12,
              }}
            />
            <Bar dataKey="count" fill="#000000" radius={[2, 2, 0, 0]} maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="bar-chart-axis">
        <span>24 h ago</span>
        <span>now</span>
      </div>
    </section>
  );
}
