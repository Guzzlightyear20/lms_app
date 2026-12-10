import { describe, it, expect } from 'vitest';
import { videoEmbedUrl } from './videoEmbedUrl';

describe('videoEmbedUrl', () => {
  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s',
    'https://youtu.be/dQw4w9WgXcQ?si=abc',
    'https://m.youtube.com/shorts/dQw4w9WgXcQ',
  ])('embeds YouTube link %s', (link) => {
    expect(videoEmbedUrl(link)).toBe('https://www.youtube.com/embed/dQw4w9WgXcQ');
  });

  it('embeds Vimeo links, keeping the unlisted hash', () => {
    expect(videoEmbedUrl('https://vimeo.com/76979871')).toBe('https://player.vimeo.com/video/76979871');
    expect(videoEmbedUrl('https://vimeo.com/76979871/ab12')).toBe('https://player.vimeo.com/video/76979871?h=ab12');
  });

  it.each(['https://example.com/clase.mp4', 'no es un link', 'https://youtube.com/@canal'])(
    'leaves %s to the video tag',
    (link) => {
      expect(videoEmbedUrl(link)).toBeNull();
    },
  );
});
