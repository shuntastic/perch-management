import { expect, userEvent, within } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { contact } from '../../storybook/fixtures';
import { ContactForm } from './ContactForm';

const meta = {
  title: 'Blocks/Contact form',
  component: ContactForm,
  args: { block: contact },
  decorators: [
    (Story) => (
      <div style={{ padding: '4rem 0' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ContactForm>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const MinimalFields: Story = {
  args: { block: { ...contact, fields: { name: true, email: true, phone: false, message: true } } },
};
export const ValidationErrors: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /send message/i }));
    await expect(await canvas.findAllByText(/required|enter|valid/i)).not.toHaveLength(0);
  },
};
