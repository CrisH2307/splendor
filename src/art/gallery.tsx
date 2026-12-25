import { render } from 'preact';
import { SKETCHES } from '../engine/content.ts';
import { COLLECTORS } from '../engine/collectors.ts';
import { CollectorPortrait, Dab, FormIcon, Icon, ICONS, KilnDrawing, Lettering, PotDrawing, Wordmark } from './index.tsx';

const ids = SKETCHES.map((_, i) => i);

function App() {
  return (
    <main>
      <section class="sky">
        <h2>Lettering</h2>
        <div class="row"><Wordmark height={110} /></div>
        <div style={{ fontSize: '40px', lineHeight: 1.3 }}>
          <Lettering text="The kiln opens" /> <br />
          <Lettering text="Quick game" /> <Lettering text="Today's kiln" /> <Lettering text="How to play?" /> <br />
          <Lettering text="0123456789" /> <Lettering text="17 of 18" /> <br />
          <Lettering text="Hamburgefonstiv jkpqwxyz" /> <br />
          <Lettering text="ABCDEFGHIJKLMNOPQRSTUVWXYZ" />
        </div>
        <div style={{ fontSize: '20px' }}><Lettering text="Porcelain" /> <Lettering text="Stoneware" /> <Lettering text="Earthenware" /> <Lettering text="Rook wins by 3" /></div>
        <div style={{ fontSize: '30px', background: '#3e7b47', padding: '10px' }}><Lettering text="Goldseam town" edge="#16336b" /></div>
      </section>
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
      <section>
        <h2>Dabs: 18px, 24px and 96px</h2>
        <div class="row">
          {[0, 1, 2, 3, 4, 5].map((g) => (
            <span key={g} class="pair">
              <Dab glaze={g} size={18} /><Dab glaze={g} size={24} /><Dab glaze={g} size={96} />
              <Dab glaze={g} size={24} empty />
            </span>
          ))}
        </div>
      </section>
      <section class="sky">
        <h2>Forms and icons</h2>
        <div class="row">
          {[0, 1, 2, 3, 4].map((f) => <FormIcon key={f} form={f} size={48} />)}
        </div>
        <div class="grid icons">
          {ICONS.map((name) => (
            <span key={name} class="ico"><Icon name={name} size={24} /><small>{name}</small></span>
          ))}
        </div>
      </section>
      <section>
        <h2>Collectors at 48px and 128px</h2>
        <div class="grid people">
          {COLLECTORS.map((c) => (
            <span key={c.id} class="person"><CollectorPortrait id={c.id} size={48} /><CollectorPortrait id={c.id} size={128} /><small>{c.name}</small></span>
          ))}
        </div>
      </section>
      <section>
        <h2>Kiln drawing: two potters, one empty; four potters</h2>
        <div class="row">
          <KilnDrawing pots={[{ sketch: 0, seams: 0 }, null]} />
          <KilnDrawing pots={[{ sketch: 5, seams: 2 }, { sketch: 12, seams: 0 }]} />
          <KilnDrawing pots={[{ sketch: 3, seams: 1 }, { sketch: 8, seams: 0 }, { sketch: 20, seams: 3 }, { sketch: 31, seams: 0 }]} />
        </div>
      </section>
      <section class="sky">
        <h2>Wordmark at 28px and 200px</h2>
        <div class="stack">
          <Wordmark height={28} />
          <Wordmark height={200} />
        </div>
      </section>
    </main>
  );
}

render(<App />, document.getElementById('app')!);
