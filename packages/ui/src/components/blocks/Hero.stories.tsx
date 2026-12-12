import type { Meta, StoryObj } from '@storybook/react-vite';
import { hero } from '../../storybook/fixtures';
import { Hero } from './Hero';

const meta = { title: 'Blocks/Hero', component: Hero, args: { block: hero } } satisfies Meta<
  typeof Hero
>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Centered: Story = {
  args: { block: { ...hero, positionX: 'center', textAlign: 'center' } },
};
export const CenteredInMiddle: Story = {
  args: { block: { ...hero, positionX: 'center', positionY: 'center', textAlign: 'center' } },
};
export const TopRight: Story = {
  args: { block: { ...hero, positionX: 'right', positionY: 'top', textAlign: 'right' } },
};
/** The block sits on the right while the lines stay left-aligned. */
export const RightBlockLeftText: Story = {
  args: { block: { ...hero, positionX: 'right', positionY: 'center', textAlign: 'left' } },
};
export const ImageOnly: Story = {
  args: { block: { ...hero, title: undefined, text: undefined, cta: undefined } },
};
export const OutlinedCta: Story = {
  args: {
    block: {
      ...hero,
      cta: { label: 'Contact the office', href: '#contact', variant: 'outlined', newTab: false },
    },
  },
};
