import type { Meta, StoryObj } from '@storybook/react-vite';
import { map } from '../../storybook/fixtures';
import { MapBlock } from './MapBlock';

const meta = {
  title: 'Blocks/Map',
  component: MapBlock,
  args: { block: map },
  decorators: [
    (Story) => (
      <div style={{ padding: '4rem 0' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MapBlock>;
export default meta;
type Story = StoryObj<typeof meta>;

export const SideBySide: Story = {};
export const Stacked: Story = { args: { block: { ...map, layout: 'stacked' } } };
