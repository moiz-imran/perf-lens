import { createRoot } from 'react-dom/client';
import App from './App';
import { buildSearchIndex } from './search';
import './styles.css';

// Build the product search index up front so the search box is "instant".
const searchIndex = buildSearchIndex();

createRoot(document.getElementById('root')!).render(<App searchIndex={searchIndex} />);
