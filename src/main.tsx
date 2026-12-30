import { render } from 'preact';
import '@fontsource-variable/bricolage-grotesque/index.css';
import './style.css';
import { App } from './ui/App';

render(<App />, document.getElementById('app')!);
