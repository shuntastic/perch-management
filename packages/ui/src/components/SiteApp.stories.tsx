import type { Meta, StoryObj } from '@storybook/react-vite';
import { sampleSite } from '../storybook/fixtures';
import { SiteApp } from './SiteApp';

const meta = {
  title: 'Site/Full page',
  component: SiteApp,
  args: { content: sampleSite() },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof SiteApp>;
export default meta;
type Story = StoryObj<typeof meta>;

export const SinglePageSite: Story = {};
export const SolidHeader: Story = {
  args: { content: sampleSite({ header: { style: 'solid' } }) },
};
export const CoastalTheme: Story = {
  args: { content: sampleSite({ colors: { primary: '#0b4f6c', surface: '#eef4f7' } }) },
};
