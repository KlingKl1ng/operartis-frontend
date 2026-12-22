// Texts of the blog page; English is in blog.html. The articles have their own files in texts/.
import type { MarkupText } from '../site/language';

const vi = {
  'blog.h': 'Lập kế hoạch trông có vẻ dễ, cho đến khi bạn thử.',
  'blog.p': 'Những bài viết ngắn về các kế hoạch khó lập bằng tay. Mỗi bài bắt đầu bằng một bài toán nhỏ để bạn tự giải.',
  'blog.new': 'Bài mới nhất',
  'blog.more': 'Thêm những kế hoạch để thử.',
};

const de: Record<keyof typeof vi, string> = {
  'blog.h': 'Planen sieht leicht aus, bis man es versucht.',
  'blog.p': 'Kurze Beiträge über Pläne, die von Hand schwer zu machen sind. Jeder beginnt mit einer kleinen Aufgabe, die Sie selbst lösen können.',
  'blog.new': 'Der neueste Beitrag',
  'blog.more': 'Weitere Pläne zum Ausprobieren.',
};

export const blogMarkup: MarkupText<keyof typeof vi> = { vi, de };
