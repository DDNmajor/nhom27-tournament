import { useSearchParams } from 'react-router-dom';
import { Button, Card, PageHeader } from '../../components/ui';
import BracketView from './BracketView';
import { bracketFixtures } from './fixtures';

// Trang thử (chỉ có khi chạy dev): /dev/bracket?fixture=eight-mixed
// Vẽ BracketView với dữ liệu giả trong fixtures.ts, không cần server hay CSDL.
export default function BracketPlaygroundPage() {
  const [params, setParams] = useSearchParams();
  const current =
    bracketFixtures.find((f) => f.key === params.get('fixture')) ?? bracketFixtures[3];

  return (
    <section className="stack">
      <PageHeader
        title="Sân thử nhánh đấu"
        subtitle="Dữ liệu giả trong features/bracket/fixtures.ts, đúng dạng API thật (docs/bracket.md)."
      />
      <div className="row">
        {bracketFixtures.map((f) => (
          <Button
            key={f.key}
            size="sm"
            variant={f.key === current.key ? 'primary' : 'secondary'}
            onClick={() => setParams({ fixture: f.key })}
          >
            {f.label}
          </Button>
        ))}
      </div>
      <Card title={current.label}>
        <BracketView bracket={current.data} />
      </Card>
      <details>
        <summary className="muted">Xem JSON</summary>
        <pre>{JSON.stringify(current.data, null, 2)}</pre>
      </details>
    </section>
  );
}
