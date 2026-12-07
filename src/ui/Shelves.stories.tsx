import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { genres, shelves } from '../game/shelves';
import { DEMO_LISTS, DEMO_SONGS } from './musicDemo';
import { GenreChips, ShelfNav } from './Shelves';
import './dvd.css';
import './jukebox.css';

/** The shelves as the music machine shows them, with the genres of the open one. */
function Demo({ width = 900, searching = false, lists = DEMO_LISTS }: { width?: number; searching?: boolean; lists?: typeof DEMO_LISTS }) {
  const all = shelves(DEMO_SONGS, lists), [key, setKey] = useState(all[0]?.key ?? ''), [g, setG] = useState(''), shelf = all.find((s) => s.key === key);
  return (
    <div className="dvd jukebox" style={{ position: 'relative', width, padding: 12, display: 'grid', gap: 10 }}>
      <ShelfNav shelves={all} current={key} searching={searching} onPick={(k) => { setKey(k); setG(''); }} />
      <GenreChips genres={shelf ? genres(shelf.ids, DEMO_SONGS) : []} genre={g} onPick={setG} />
    </div>
  );
}
const meta = { title: 'Музика/Полиці', component: Demo } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A wide screen: playlists pinned on top of the column, then every song and the decades. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focusVisible: true } } };
// no Loading: the shelves are drawn from songs already loaded; the machine and the karaoke show the loading state
// no Error: nothing is fetched here; a failed fetch reaches the shelves as an empty library
/** While searching no shelf is marked: the search looks through every song. */
export const Searching: Story = { args: { searching: true } };
/** A phone: the column folds into one row that scrolls sideways. */
export const Phone: Story = { args: { width: 375 } };
/** No playlists: every song comes first. */
export const NoPlaylists: Story = { args: { lists: [] } };
