import type { Meta, StoryObj } from '@storybook/react-vite';
import { Health, Heart, Liver, Lungs } from './Health';

/** The health panel, and below it the three low-poly organs at full, half and critical health, as the phone shows them. */
const Demo = ({ lungs, liver }: { lungs: number; liver: number }) => (
  <div style={{ width: 300, display: 'grid', gap: 16 }}>
    <Health body={{ lungs, liver }} />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 64px)', gap: 12 }}>
      {[100, 50, 10].map((v) => [<Lungs key={`l${v}`} v={v} />, <Liver key={`v${v}`} v={v} />, <Heart key={`h${v}`} v={v} />]).flat()}
    </div>
  </div>
);

const meta = { title: 'Гра/Здоров’я', component: Demo, args: { lungs: 92, liver: 85 } } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
/** The organs carry their state in a tooltip ("Легені: добре"), so hovering shows the word as well as the colour. */
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
/** A heavy smoker after a long night: grey, spotted lungs, a dark liver, the bar in red. */
export const Active: Story = { args: { lungs: 18, liver: 34 }, parameters: { pseudo: { active: true } } };
// no Loading: the panel draws the body state it is given; nothing is fetched
// no Error: there is no request that could fail; a missing value is never passed (the body always has both organs)
