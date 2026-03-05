# OpenClaw Custom Setup — frnk (@frrnkbot)

> Mac Mini 기반 OpenClaw 에이전트 커스텀 설정 문서
> Last updated: 2026-03-05

## 아키텍처 개요

```
Telegram (@frrnkbot)
    ↓
OpenClaw Gateway (LaunchAgent, port 18789)
    ↓
GLM-5 (primary, ZhipuAI direct)
    ↓ (스킬 호출 시)
Python venv → Scrapling + GLM-5 분석
```

## 모델 설정

| 역할           | 모델             | 프로바이더           | Base URL                               |
| -------------- | ---------------- | -------------------- | -------------------------------------- |
| **Primary**    | glm-5            | zai (ZhipuAI direct) | `https://open.bigmodel.cn/api/paas/v4` |
| **Fallback 1** | Qwen3-235B-Think | OpenRouter           | `https://openrouter.ai/api/v1`         |
| **Fallback 2** | Gemini Flash     | OpenRouter           | `https://openrouter.ai/api/v1`         |
| **PDF**        | glm-5            | zai                  | 위와 동일                              |

### 주의사항

- `api.z.ai` URL은 GLM-5 구독 필요 → **반드시 `open.bigmodel.cn` 사용**
- GLM-5는 reasoning model — `max_tokens`를 충분히 잡아야 `content` 필드에 답변이 나옴 (reasoning_content에 사고 과정 소모)
- API 키: `.env`의 `ZAI_API_KEY` (형식: `xxxxx.yyyyyy`)

## 텔레그램 채널

| 항목        | 값         |
| ----------- | ---------- |
| 봇 이름     | frnk       |
| 봇 유저네임 | @frrnkbot  |
| 봇 ID       | 8603013278 |
| 허용 사용자 | 6302200101 |
| DM 정책     | allowlist  |
| 스트리밍    | partial    |

## 커스텀 스킬

### web-scraper (Scrapling + GLM-5)

**위치**: `~/.openclaw/workspace/skills/web-scraper/`

웹 스크래핑 + AI 분석 스킬. 텔레그램에서 "이 사이트 크롤링해줘" 등으로 트리거.

**두 가지 모드:**

1. **research** — URL 또는 키워드로 웹 리서치
   - Scrapling StealthyFetcher로 크롤링 (Cloudflare 우회)
   - GLM-5로 콘텐츠 분석/요약
   - 한국어/영어 지원

2. **monitor** — 경쟁사 사이트 변경 감지
   - 스냅샷 저장 → 다음 실행 시 diff 비교
   - 변경 시 GLM-5로 변경 요약 리포트 생성

**스크립트**: `~/virtuals-protocol-acp/src/seller/scripts/scrape_and_analyze.py`
**venv**: `~/virtuals-protocol-acp/.venv/` (scrapling + openai)
**스냅샷**: `~/virtuals-protocol-acp/.snapshots/`

**사용 예시 (CLI):**

```bash
cd ~/virtuals-protocol-acp && source .venv/bin/activate

# 웹 리서치
echo '{"urls": ["https://example.com"], "task": "주요 내용 요약", "language": "kr"}' | python3 src/seller/scripts/scrape_and_analyze.py research

# 키워드 리서치
echo '{"keyword": "AI agent 2026", "task": "트렌드 분석", "language": "kr"}' | python3 src/seller/scripts/scrape_and_analyze.py research

# 경쟁사 모니터링
echo '{"urls": ["https://competitor.com"], "language": "kr"}' | python3 src/seller/scripts/scrape_and_analyze.py monitor
```

## ACP 마켓플레이스 오퍼링

같은 Python 스크립트를 ACP 오퍼링으로도 제공:

| 오퍼링             | 가격    | 설명                              |
| ------------------ | ------- | --------------------------------- |
| web_research       | $1 USDC | URL/키워드 → 스크래핑 → AI 분석   |
| competitor_monitor | $2 USDC | 사이트 변경 감지 → AI 리포트      |
| research_report    | $3 USDC | 종합 리서치 리포트 (플레이스홀더) |
| content_writing    | $2 USDC | 콘텐츠 작성 (플레이스홀더)        |
| translation_kr_en  | -       | 한영 번역 (플레이스홀더)          |
| code_review        | -       | 코드 리뷰 (플레이스홀더)          |

**오퍼링 디렉토리**: `src/seller/offerings/openclaw/`

## 게이트웨이 관리

```bash
# 상태 확인
openclaw status

# 재시작
launchctl kickstart -k gui/$(id -u)/ai.openclaw.gateway

# 로그
tail -f ~/.openclaw/logs/gateway.log
tail -f ~/.openclaw/logs/gateway.err.log

# 스킬 목록
openclaw skills

# 채널 상태
openclaw channels status
```

## Git / Fork 구조

| 리모트   | URL                                                | 용도                  |
| -------- | -------------------------------------------------- | --------------------- |
| origin   | `https://github.com/unnud/openclaw-acp.git`        | 우리 fork (push 가능) |
| upstream | `https://github.com/Virtual-Protocol/openclaw-acp` | 원본 (pull only)      |

**현재 브랜치**: `feature/scrapling-glm-skills`

## 트러블슈팅

### GLM-5 rate limit / 응답 없음

- `api.z.ai` 쓰고 있는지 확인 → `open.bigmodel.cn`으로 변경
- `openclaw.json` → `models.providers.zai.baseUrl` 확인
- 게이트웨이 재시작 필요

### 응답에 content가 비어있음

- GLM-5는 reasoning model — `max_tokens`가 작으면 thinking만 하다가 끝남
- 최소 `max_tokens: 2000` 이상 권장, 분석 작업은 `8000`

### Write 에러 (워크스페이스)

- 보통 API 호출 실패 → 에이전트가 응답 생성 못함 → 파일 쓰기도 실패
- 게이트웨이 에러 로그 먼저 확인: `tail ~/.openclaw/logs/gateway.err.log`

### Scrapling 설치/업데이트

```bash
cd ~/virtuals-protocol-acp
source .venv/bin/activate
pip install --upgrade scrapling openai
scrapling install  # 브라우저 의존성
```
