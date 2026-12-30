import { readFile, writeFile, mkdir, access } from 'fs/promises';
import { dirname, join } from 'path';
import { usePostgres } from '../db/index.js';
import * as pgPosts from '../db/pg-posts.js';
import { viewerHiddenAuthorIds } from './user.js';
import { isPlaceholderUserId } from './placeholderUsers.js';

export interface DatingPost {
  id: string;
  userId: string;
  type: 'warning' | 'positive';
  contentType: 'text' | 'video' | 'image';
  content: string; // Text content or video/image URL
  title?: string;
  tags?: string[];
  likes: number;
  shares: number;
  comments: Array<{
    id: string;
    userId: string;
    userName: string;
    content: string;
    createdAt: Date | string;
    replyToId?: string | null;
    replyToUserName?: string | null;
  }>;
  createdAt: Date | string;
  user?: {
    id: string;
    name: string;
    username: string;
    profilePicture: string | null;
  };
}

const BLOWING_UP_LIKES_THRESHOLD = 25;

const POSTS_CANDIDATES = [
  join(process.cwd(), 'data', 'dating-posts.json'),
  join(process.cwd(), 'server', 'data', 'dating-posts.json'),
];

async function resolvePostsPath(): Promise<string> {
  for (const p of POSTS_CANDIDATES) {
    try {
      await access(p);
      return p;
    } catch {
      /* next */
    }
  }
  const cwd = process.cwd().replace(/\\/g, '/');
  return cwd.endsWith('/server') ? POSTS_CANDIDATES[0] : POSTS_CANDIDATES[1];
}

async function readPosts(): Promise<DatingPost[]> {
  const byId = new Map<string, DatingPost>();
  const MAX_INLINE = 400_000; // skip giant base64 blobs that freeze the feed API
  for (const p of POSTS_CANDIDATES) {
    try {
      const data = await readFile(p, 'utf-8');
      const posts = JSON.parse(data) as DatingPost[];
      if (!Array.isArray(posts)) continue;
      for (const post of posts) {
        if (!post?.id) continue;
        const content = typeof post.content === 'string' ? post.content : '';
        if (content.length > MAX_INLINE && content.startsWith('data:')) {
          console.warn(`Skipping oversized inline media post ${post.id} (${content.length} chars)`);
          continue;
        }
        byId.set(post.id, {
          ...post,
          likes: post.likes ?? 0,
          shares: post.shares ?? 0,
          createdAt: post.createdAt ? new Date(post.createdAt) : new Date(),
          comments: (post.comments || []).map((c: any) => ({
            ...c,
            createdAt: c.createdAt ? new Date(c.createdAt) : new Date(),
          })),
        });
      }
    } catch {
      /* next */
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

/** Hybrid feed ranking: recommendations, recency, and short-video velocity (personalized when userId provided). */
export async function getFeedPosts(options?: {
  userId?: string | null;
  mode?: import('./feedAlgorithm.js').FeedMode;
}): Promise<import('./feedAlgorithm.js').RankedPost[]> {
  if (usePostgres()) return pgPosts.getFeedPosts(options);
  const { attachViewCounts } = await import('./feedEngagement.js');
  const { rankFeedPosts } = await import('./feedAlgorithm.js');
  const { getUserFeedProfile } = await import('./feedEngagement.js');

  const hidden = await viewerHiddenAuthorIds(options?.userId);
  const viewerId = String(options?.userId || '');
  const posts = (await readPosts()).filter(
    (post) =>
      !(post.tags || []).includes('profile-gallery') &&
      !isPlaceholderUserId(post.userId) &&
      (!hidden.has(String(post.userId)) || String(post.userId) === viewerId)
  );
  const withViews = await attachViewCounts(posts);
  const profile = options?.userId ? await getUserFeedProfile(options.userId) : null;
  const { posts: ranked } = rankFeedPosts(withViews, {
    userId: options?.userId,
    profile,
    mode: options?.mode || 'for_you',
  });
  return ranked;
}

export async function getBlowingUpCount(): Promise<number> {
  if (usePostgres()) return pgPosts.getBlowingUpCount();
  const posts = await readPosts();
  return posts.filter((p) => (p.likes || 0) >= BLOWING_UP_LIKES_THRESHOLD).length;
}

export async function sharePost(postId: string): Promise<boolean> {
  if (usePostgres()) return pgPosts.sharePost(postId);
  const posts = await readPosts();
  const i = posts.findIndex((p) => p.id === postId);
  if (i === -1) return false;
  posts[i].shares = (posts[i].shares || 0) + 1;
  await writePosts(posts);
  return true;
}

async function writePosts(posts: DatingPost[]): Promise<void> {
  const path = await resolvePostsPath();
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(posts, null, 2));
}

export async function createPost(post: Omit<DatingPost, 'id' | 'createdAt' | 'likes' | 'shares' | 'comments'>): Promise<DatingPost> {
  if (usePostgres()) return pgPosts.createPost(post);
  const posts = await readPosts();
  const newPost: DatingPost = {
    ...post,
    id: Date.now().toString(),
    likes: 0,
    shares: 0,
    comments: [],
    createdAt: new Date(),
  };
  posts.unshift(newPost); // Add to beginning for newest first
  await writePosts(posts);
  return newPost;
}

export async function getAllPosts(): Promise<DatingPost[]> {
  const posts = usePostgres() ? await pgPosts.getAllPosts() : await readPosts();
  return posts.filter((post) => !isPlaceholderUserId(post.userId));
}

export async function getPostById(postId: string): Promise<DatingPost | null> {
  if (usePostgres()) return pgPosts.getPostById(postId);
  const posts = await readPosts();
  return posts.find(p => p.id === postId) || null;
}

export async function likePost(postId: string): Promise<boolean> {
  if (usePostgres()) return pgPosts.likePost(postId);
  const posts = await readPosts();
  const postIndex = posts.findIndex(p => p.id === postId);
  if (postIndex !== -1) {
    posts[postIndex].likes = (posts[postIndex].likes || 0) + 1;
    await writePosts(posts);
    return true;
  }
  return false;
}

/** Simulator/seed helper: set likes/shares/comments in a single write. */
export async function patchPostEngagement(
  postId: string,
  patch: {
    likes?: number;
    shares?: number;
    comments?: Array<{ userId: string; userName: string; content: string }>;
  }
): Promise<boolean> {
  if (usePostgres()) {
    // Best-effort via existing ops for PG
    if (typeof patch.likes === 'number') {
      for (let i = 0; i < Math.min(patch.likes, 40); i++) await pgPosts.likePost(postId).catch(() => {});
    }
    if (typeof patch.shares === 'number') {
      for (let i = 0; i < Math.min(patch.shares, 20); i++) await pgPosts.sharePost(postId).catch(() => {});
    }
    for (const c of patch.comments || []) {
      await pgPosts.addComment(postId, c).catch(() => {});
    }
    return true;
  }
  const posts = await readPosts();
  const i = posts.findIndex((p) => p.id === postId);
  if (i === -1) return false;
  if (typeof patch.likes === 'number') posts[i].likes = patch.likes;
  if (typeof patch.shares === 'number') posts[i].shares = patch.shares;
  if (patch.comments?.length) {
    if (!posts[i].comments) posts[i].comments = [];
    const base = Date.now();
    for (let c = 0; c < patch.comments.length; c++) {
      posts[i].comments.push({
        ...patch.comments[c],
        id: `${base}-${c}`,
        createdAt: new Date(),
      });
    }
  }
  await writePosts(posts);
  return true;
}

export async function addComment(postId: string, comment: Omit<DatingPost['comments'][0], 'id' | 'createdAt'>): Promise<boolean> {
  if (usePostgres()) return pgPosts.addComment(postId, comment);
  const posts = await readPosts();
  const postIndex = posts.findIndex(p => p.id === postId);
  if (postIndex !== -1) {
    if (!posts[postIndex].comments) {
      posts[postIndex].comments = [];
    }
    posts[postIndex].comments.push({
      ...comment,
      id: Date.now().toString(),
      createdAt: new Date(),
    });
    await writePosts(posts);
    return true;
  }
  return false;
}

export async function deletePostsByUser(userId: string): Promise<string[]> {
  const id = String(userId);
  const urls: string[] = [];
  if (usePostgres()) urls.push(...(await pgPosts.deletePostsByUser(id)));
  const posts = await readPosts();
  for (const post of posts) {
    if (String(post.userId) === id && post.content) urls.push(post.content);
  }
  const kept = posts.filter((post) => String(post.userId) !== id);
  if (kept.length !== posts.length) await writePosts(kept);
  return urls;
}

export async function deletePost(postId: string, userId: string): Promise<boolean> {
  if (usePostgres()) return pgPosts.deletePost(postId, userId);
  const posts = await readPosts();
  const filtered = posts.filter(p => !(p.id === postId && p.userId === userId));
  if (filtered.length < posts.length) {
    await writePosts(filtered);
    return true;
  }
  return false;
}




