import type { Meta, StoryObj } from '@storybook/react-vite';
import { gallery } from '../../storybook/fixtures';
import { Gallery } from './Gallery';

const meta = {
  title: 'Blocks/Gallery',
  component: Gallery,
  args: { block: gallery },
  decorators: [
    (Story) => (
      <div style={{ padding: '4rem 0' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Gallery>;
export default meta;
type Story = StoryObj<typeof meta>;

export const FadeContained: Story = {};
export const SlideFullWidth: Story = {
  args: { block: { ...gallery, layout: 'full-width', transition: 'slide' } },
};
export const NarrowMaxWidth: Story = { args: { block: { ...gallery, maxWidth: 640 } } };
export const Autoplay: Story = {
  args: { block: { ...gallery, autoplay: true, intervalMs: 3000 } },
};
export const SingleImage: Story = {
  args: { block: { ...gallery, images: gallery.images.slice(0, 1) } },
};
