import type { Meta, StoryObj } from '@storybook/react-vite';
import { color, font, glass, layer, radius, space } from './tokens';

const meta = { title: 'Основа/Токени' } satisfies Meta;
export default meta;

export const All: StoryObj = {
  render: () => (
    <div style={{ display: 'grid', gap: space.lg, width: 'min(680px, 100%)' }}>
      <section style={{ ...glass.bar, borderRadius: radius.panel, padding: space.lg }}>
        <b style={{ fontSize: font.size.title }}>Скло бару</b>
        <p style={{ margin: `${space.sm}px 0` }}>Так виглядає панель поверх сцени.</p>
        <span style={{ ...glass.chip, borderRadius: radius.round, padding: `${space.xs}px ${space.md}px` }}>Наживо: 12</span>
      </section>
      <section className="panel" style={{ padding: space.lg, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: space.sm }}>
        {Object.entries(color).map(([name, hex]) => <div key={name} style={{ fontSize: font.size.caption }}><div style={{ height: 40, borderRadius: radius.control, background: hex, border: '1px solid #0002' }} />{name}<br />{hex}</div>)}
      </section>
      <section className="panel" style={{ padding: space.lg, fontSize: font.size.small }}>{Object.entries(layer).map(([name, z]) => `${name} ${z}`).join(' · ')}</section>
    </div>
  ),
};
