const LINKS = ['Home', 'Tents', 'Packs', 'Footwear', 'Sale'];
const HIGHLIGHTED = ['Sale', 'Tents'];

export default function Nav() {
  const items = [];
  for (const link of LINKS) {
    let highlighted = false;
    for (const name of HIGHLIGHTED) {
      if (name === link) highlighted = true;
    }
    items.push(
      <li key={link} className={highlighted ? 'nav-hot' : undefined}>
        {link}
      </li>
    );
  }
  return (
    <nav>
      <ul className="nav">{items}</ul>
    </nav>
  );
}
