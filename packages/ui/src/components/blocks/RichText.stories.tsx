import type { Meta, StoryObj } from '@storybook/react-vite';
import { richText } from '../../storybook/fixtures';
import { RichText } from './RichText';

const meta = {
  title: 'Blocks/Rich text',
  component: RichText,
  args: { block: richText },
  decorators: [
    (Story) => (
      <div style={{ padding: '4rem 0' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RichText>;
export default meta;
type Story = StoryObj<typeof meta>;

export const OneColumn: Story = {};
export const TwoColumns: Story = { args: { block: { ...richText, columns: 'two' } } };
