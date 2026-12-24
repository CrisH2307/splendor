import { render } from 'preact';
import { SKETCHES } from '../engine/content.ts';
import { PotDrawing } from './pot.tsx';

const ids = SKETCHES.map((_, i) => i);

function App() {
  return (
    <main>
      <section>
        <h2>Pots at 240px</h2>
        <div class="row">
          {[0, 1, 2, 3, 4].map((id) => <PotDrawing key={id} id={id} size={240} seams={id % 2 ? 2 : 0} />)}
        </div>
      </section>
      <section class="sky">
        <h2>Every sketch at 72px</h2>
        <div class="grid">
          {ids.map((id) => <PotDrawing key={id} id={id} size={72} seams={id % 4 === 0 ? 1 : 0} />)}
        </div>
      </section>
    </main>
  );
}

render(<App />, document.getElementById('app')!);
