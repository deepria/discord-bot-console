export const runtimeHelp: Readonly<Partial<Record<string, string>>> = {
  call_prefixes: "메시지 첫머리에서 어떤 문구를 리오 호출로 인식할지 정해요.",
  other_bot_call_prefixes:
    "자동 응답을 건너뛸 때, 어떤 첫머리 문구를 다른 봇 호출로 볼지 정해요.",
  dm_always_reply: "켜면 DM에서 멘션이나 호출어 없이도 리오가 답해요.",
  always_reply_channel_ids:
    "지정한 서버 채널에서는 리오를 부르지 않아도 자동 응답을 시도해요.",
  cooldown:
    "값을 높이면 연달아 보낸 메시지에 리오가 답할 수 있는 간격이 길어져요.",
  output_tokens:
    "고정 모델이 한 번에 생성할 수 있는 답변 길이를 토큰 단위로 제한해요.",
  chat_web_search: "켜면 리오가 채팅 답변에 웹 검색 결과를 사용할 수 있어요.",
  community_lore: "켜면 관련 커뮤니티 밈이나 반응을 답변에 참고할 수 있어요.",
  lore_tool_enabled:
    "켜면 답변을 만드는 모델이 필요할 때 세계관 자료를 추가로 찾아볼 수 있어요.",
  lore_max_items:
    "세계관 검색 결과에서 한 번에 참고할 수 있는 항목 수를 제한해요.",
  lore_max_chars: "세계관 검색 결과를 답변에 넘길 때 전체 글자 수를 제한해요.",
  runtime_default_location:
    "장소 추천이나 날씨에 지역이 빠졌을 때 사용할 지역을 정해요.",
  public_memory_in_dm:
    "켜면 DM 상대가 접근할 수 있는 공개 서버에서 그 사람이 남긴 기억을 참고할 수 있어요.",
  external_context_policy:
    "‘채널 문맥 포함’으로 바꾸면 모델에 보내는 문맥에 리오를 부르지 않은 채널 대화도 들어갈 수 있어요.",
  channel_context_chars:
    "답변에 참고할 최근 채널 대화의 글자 수를 제한해요. 0이면 최근 채널 문맥을 넣지 않아요.",
  history_max_chars: "저장된 과거 대화를 답변에 얼마나 길게 가져올지 정해요.",
};

export const startupHelp: Readonly<Partial<Record<string, string>>> = {
  character_prompt: "리오의 기본 성격, 말투, 답변 지침을 바꿔요.",
  ordinary_relationship_prompt:
    "일반 사용자에게 리오가 어떤 관계와 호칭으로 대할지 정해요.",
  admin_relationship_prompt:
    "등록된 봇 관리자에게 적용할 관계와 호칭을 정해요.",
  bare_call_text:
    "사용자가 리오를 부르고 질문을 덧붙이지 않았을 때 보낼 문구예요.",
  automated_bare_call_text:
    "다른 봇이 리오를 부르고 질문을 덧붙이지 않았을 때 보낼 문구예요.",
  empty_reply_text: "최종 답변이 비어 있으면 이 문구를 보내요.",
  error_reply_text: "답변 처리 중 오류가 나면 이 문구를 보내요.",
  input_limit_reply_text:
    "입력이 너무 길면 이 문구를 보내요. {limit}에는 현재 입력 한도가 들어가요.",
  memory_reset_reply_text:
    "답변을 만드는 도중 사용 중이던 기억이 무효화되면, 생성한 답변 대신 이 문구를 보내요.",
  provider: "리오의 답변 생성에 사용할 AI 서비스를 바꿔요.",
  model: "고정 모드에서 답변을 만드는 모델을 바꿔요.",
  memory_provider: "기억 요약과 추출에 사용할 AI 서비스를 바꿔요.",
  memory_model: "기억 처리에서 고정 모델을 사용할 때 어떤 모델을 쓸지 정해요.",
  model_routing_mode:
    "fixed는 지정한 답변 모델을 쓰고, adaptive는 요청에 따라 빠른 모델과 정밀 모델을 골라요.",
  fast_model: "자동 선택에서 점수가 전환 기준보다 낮을 때 사용할 모델이에요.",
  smart_model: "자동 선택에서 점수가 전환 기준 이상일 때 사용할 모델이에요.",
  fast_output_tokens:
    "빠른 모델이 선택됐을 때 답변을 얼마나 길게 생성할 수 있는지 정해요.",
  smart_output_tokens:
    "정밀 모델이 선택됐을 때 답변을 얼마나 길게 생성할 수 있는지 정해요.",
  memory_output_tokens:
    "기억 요약·추출 요청에서 모델이 생성할 수 있는 토큰 수를 제한해요.",
  model_routing_smart_threshold:
    "값을 낮추면 자동 선택에서 정밀 모델이 더 자주 쓰여요.",
  memory_routing_smart_threshold:
    "값을 낮추면 기억 요약에 정밀 모델이 더 자주 쓰여요. 자동 모드에서 답변과 기억 제공자가 같을 때 적용돼요.",
  runtime_timezone:
    "리오가 현재 시각과 날짜를 해석할 때 사용할 시간대를 정해요.",
  bot_admin_ids:
    "관리자 권한과 관리자용 관계·호칭을 적용할 Discord 계정을 정해요.",
  allowed_guild_ids:
    "목록을 채우면 지정한 서버에서만 리오가 서버 메시지를 처리해요. 비워두면 서버 ID로 제한하지 않아요.",
  history_turns: "최근 대화 기억으로 보관할 턴 수를 정해요.",
  summary_every: "새 대화가 몇 턴 쌓였을 때 기억 요약을 시작할지 정해요.",
  concurrency: "리오가 동시에 처리할 수 있는 답변 요청 수를 정해요.",
  pending_limit:
    "처리 중이거나 대기 중인 요청이 이 수에 도달하면 새 메시지를 건너뛰어요.",
  input_limit: "이 길이를 넘는 입력에는 답변 대신 길이 제한 안내를 보내요.",
  chunk_limit:
    "값을 낮추면 긴 답변이 더 짧은 Discord 메시지 여러 개로 나뉘어요. 이모지 등은 UTF-16 단위로 계산해요.",
  reply_to_rio: "켜면 리오 메시지에 멘션을 끄고 답글을 달아도 응답해요.",
  reply_to_external_bots:
    "켜면 서버에서 다른 봇이 리오를 직접 부를 때도 답해요.",
  auto_reply_skip_other:
    "켜면 다른 사람이나 봇을 향한 메시지로 판단했을 때 자동 응답을 건너뛰어요.",
  live_info_keywords:
    "여기에 적은 표현이 들어간 일반 질문을 최신 정보가 필요한 질문으로 분류해요.",
  local_search_keywords:
    "여기에 적은 표현이 들어간 질문을 장소 검색으로 분류해요.",
  lore_search_keywords:
    "여기에 적은 표현이 들어간 질문을 세계관 자료 조회 대상으로 판단해요.",
  search_route_priority:
    "한 질문이 두 조건에 모두 맞으면 어떤 경로를 먼저 적용할지 정해요.",
  live_search_enabled:
    "끄면 최신 정보가 필요한 질문에 웹 검색을 사용하지 않아요. 장소 검색은 별도로 설정해요.",
  local_search_enabled:
    "끄면 장소 추천이나 주변 정보 요청에 전용 검색 경로를 사용하지 않아요.",
  lore_search_enabled:
    "끄면 답변에 세계관 자료를 자동으로 찾아 붙이거나 모델이 세계관 검색 도구를 사용하는 동작을 멈춰요.",
};

export const policyHelp = {
  memory:
    "선택한 범위에서 기존 기억을 읽을지, 새 대화를 기억에 저장할지 각각 정해요.",
  chatlog:
    "끄면 선택한 범위의 채팅 로그 수집과 답변용 최근 채팅 문맥 사용을 멈춰요.",
  capture:
    "일반 채널 대화까지 모을지, 리오를 직접 호출한 대화만 모을지 정해요. 변경하면 메모리에 쌓인 최근 채널 문맥이 비워져요.",
};
