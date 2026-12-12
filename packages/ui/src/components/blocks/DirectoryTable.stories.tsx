import type { Meta, StoryObj } from '@storybook/react-vite';
import { directory } from '../../storybook/fixtures';
import { DirectoryTable } from './DirectoryTable';

const meta = {
  title: 'Blocks/Directory table',
  component: DirectoryTable,
  args: { block: directory },
  decorators: [
    (Story) => (
      <div style={{ padding: '4rem 0' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DirectoryTable>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const TwoColumns: Story = {
  args: {
    block: {
      ...directory,
      title: 'Suites',
      columns: ['Business', 'Suite'],
      rows: directory.rows.map((r) => [r[0] ?? '', r[1] ?? '']),
    },
  },
};
export const ManyColumnsScrollsOnSmallScreens: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: {
    block: {
      ...directory,
      columns: [...directory.columns, 'Email', 'Notes'],
      rows: directory.rows.map((r) => [...r, 'office@example.com', 'Validated parking']),
    },
  },
};
