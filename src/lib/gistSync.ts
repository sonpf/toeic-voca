import type { PersistedState } from '../types';
import { exportStateJson, mergePersistedStates } from './storage';

const GIST_FILENAME = 'toeic-voca-30-sync.json';
const GIST_DESC = 'TOEIC VOCA 30 학습 기록 동기화 (비공개)';

interface GistApiResponse {
  id: string;
  files?: Record<string, { content?: string }>;
  message?: string;
}

function headers(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };
}

export async function pushToGist(state: PersistedState): Promise<{ gistId: string }> {
  const token = state.settings.gistToken.trim();
  if (!token) throw new Error('GitHub 개인 액세스 토큰(PAT)을 먼저 입력해 주세요.');

  const payload = exportStateJson(state);
  const existingId = state.settings.gistId.trim();

  if (existingId) {
    const res = await fetch(`https://api.github.com/gists/${existingId}`, {
      method: 'PATCH',
      headers: headers(token),
      body: JSON.stringify({
        description: GIST_DESC,
        files: { [GIST_FILENAME]: { content: payload } },
      }),
    });
    const data = (await res.json()) as GistApiResponse;
    if (!res.ok) throw new Error(data.message || `Gist 업데이트 실패 (${res.status})`);
    return { gistId: data.id };
  }

  const res = await fetch('https://api.github.com/gists', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({
      description: GIST_DESC,
      public: false,
      files: { [GIST_FILENAME]: { content: payload } },
    }),
  });
  const data = (await res.json()) as GistApiResponse;
  if (!res.ok) throw new Error(data.message || `비공개 Gist 생성 실패 (${res.status})`);
  return { gistId: data.id };
}

export async function pullAndMergeFromGist(local: PersistedState): Promise<PersistedState> {
  const token = local.settings.gistToken.trim();
  const gistId = local.settings.gistId.trim();
  if (!token) throw new Error('GitHub 개인 액세스 토큰(PAT)을 먼저 입력해 주세요.');
  if (!gistId) throw new Error('Gist ID가 비어 있어요. 먼저 한 번 올리거나 기존 Gist ID를 입력해 주세요.');

  const res = await fetch(`https://api.github.com/gists/${gistId}`, {
    method: 'GET',
    headers: headers(token),
  });
  const data = (await res.json()) as GistApiResponse;
  if (!res.ok) throw new Error(data.message || `Gist 불러오기 실패 (${res.status})`);

  const content = data.files?.[GIST_FILENAME]?.content;
  if (!content) throw new Error(`Gist 안에 ${GIST_FILENAME} 파일이 없어요.`);
  const remote = JSON.parse(content) as PersistedState;
  return mergePersistedStates(local, remote);
}
