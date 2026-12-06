import { useEffect, useState } from 'react';
import _ from 'lodash';
import Nav from './Nav';
import { settings } from './config';
import type { SearchIndex } from './search';

const PRODUCTS = ['summit tent', 'trail pack', 'ridge boot', 'camp stove'];

export default function App({ searchIndex }: { searchIndex: SearchIndex }) {
  // The promo slot is filled once the (simulated) campaign lookup returns.
  const [promo, setPromo] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setPromo(settings.showPromo), 500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <main>
      <Nav />
      {promo && <img src="/ad-banner.jpg" alt="Winter sale: 30% off" className="ad" />}
      <section className="hero">
        <img
          src="/hero.jpg"
          width={4000}
          height={2667}
          loading="lazy"
          alt="Hikers on a ridge at sunrise"
          className="hero-img"
        />
        <h1>Gear for the long trail</h1>
      </section>
      <h2>Best sellers</h2>
      <ul className="products">
        {PRODUCTS.map(name => (
          <li key={name}>{_.startCase(name)}</li>
        ))}
      </ul>
      <p className="note">{searchIndex.terms.size} search terms ready.</p>
    </main>
  );
}
