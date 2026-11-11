import { previewHome } from '@bridle/domain';

export interface HomePreviewProvider {
  readonly mode: 'mock';
  getHome(): Promise<typeof previewHome>;
}

export function createMockHomeProvider(): HomePreviewProvider {
  return { mode: 'mock', async getHome() { return previewHome; } };
}
