import { expect, userEvent, within } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { protectedLinks } from '../../storybook/fixtures';
import { MOCK_PASSWORD } from '../../storybook/mockApi';
import { ProtectedLinks } from './ProtectedLinks';

const meta = {
  title: 'Blocks/Protected links',
  component: ProtectedLinks,
  args: { block: protectedLinks },
  decorators: [
    (Story) => (
      <div style={{ padding: '4rem 0' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ProtectedLinks>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Locked: Story = {};
export const WrongPassword: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByLabelText(/password/i), 'nope');
    await userEvent.click(canvas.getByRole('button', { name: /view documents/i }));
    await expect(await canvas.findByRole('alert')).toBeVisible();
  },
};
export const Unlocked: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByLabelText(/password/i), MOCK_PASSWORD);
    await userEvent.click(canvas.getByRole('button', { name: /view documents/i }));
    await expect(await canvas.findByRole('link', { name: /HOA meeting calendar/i })).toBeVisible();
  },
};
