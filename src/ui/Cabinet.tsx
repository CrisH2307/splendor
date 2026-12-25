import { Dab, PotDrawing } from '../art/index.tsx';
import { GLAZES, SKETCHES } from '../engine/content.ts';
import { shelfOf } from '../session/cabinet.ts';
import { Dialog } from './Plates.tsx';
import type { Finished } from './parts.tsx';
import { GLAZE_NAME, potName } from './text.ts';

/** Every pot there is, one glaze to a shelf. Those that came home can be taken down, the others are still to be made. */
export function CabinetPlate({ pots, onPot, onClose }: { pots: ReadonlyMap<number, number>; onPot: (pot: Finished) => void; onClose: () => void }) {
  return (
    <Dialog title="Your pots" kind="cabinet" onClose={onClose}>
      <p>You have made {pots.size} of {SKETCHES.length} pots{pots.size < SKETCHES.length ? ', and the pale ones are still missing' : ''}. Take one of yours down and turn it around.</p>
      {GLAZES.map((_, glaze) => {
        const shelf = shelfOf(glaze);
        return (
          <section key={glaze}>
            <h3><Dab glaze={glaze} /> {GLAZE_NAME(glaze)} <em>{shelf.filter((id) => pots.has(id)).length} of {shelf.length}</em></h3>
            <ul>
              {shelf.map((sketch) => {
                const seams = pots.get(sketch);
                const name = potName(sketch);
                return (
                  <li key={sketch}>
                    {seams === undefined
                      ? <span role="img" aria-label={`${name}, still to be made`} title={name}><PotDrawing id={sketch} /></span>
                      : <button type="button" aria-label={`${name}${seams > 0 ? ', paid with gold' : ''}`} title={name} onClick={() => onPot({ sketch, seams })}><PotDrawing id={sketch} seams={seams} /></button>}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <div class="buttons"><button type="button" class="primary" onClick={onClose}>Close</button></div>
    </Dialog>
  );
}
