import BottleCard from './BottleCard.jsx';

export default function BottleGrid({ bottles, animKey = '' }) {
  return (
    <ul className="bottle-grid" key={animKey}>
      {bottles.map((b, i) => (
        <li key={b.id}>
          <BottleCard bottle={b} index={i} />
        </li>
      ))}
    </ul>
  );
}
