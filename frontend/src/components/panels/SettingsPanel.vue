<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { api } from "../../services/api";
import type { SettingsGuild } from "../../types/api";
import { useOperationsStore } from "../../stores/operations";
import { formatKst } from "../../utils/format";
import { policyHelp, runtimeHelp } from "../../domain/settingsHelp";
import ConfirmDialog from "../common/ConfirmDialog.vue";
import SettingHelp from "../common/SettingHelp.vue";
import ConsoleContentPanel from "./ConsoleContentPanel.vue";
import PresencePanel from "./PresencePanel.vue";
import StartupSettingsPanel from "./StartupSettingsPanel.vue";

const props = defineProps<{
  canManagePresence?: boolean;
  workspace?: boolean;
}>();

const panel = ref<HTMLElement | null>(null);
const emit = defineEmits<{ close: [] }>();
const store = useOperationsStore();
const {
  runtimeSettings,
  runtimeSettingsError,
  runtimeSettingsLoading,
  runtimeConfigAuditEvents,
  runtimeConfigAuditError,
  runtimeConfigAuditLoading,
  runtimeSettingPending,
  runtimeSettingResult,
  policySettings,
  policySettingsError,
  policySettingsLoading,
  policySettingPending,
} = storeToRefs(store);
const editing = ref<(typeof runtimeSettings.value)[number] | null>(null);
const draft = ref("");
const search = ref("");
const guilds = ref<SettingsGuild[]>([]);
const selectedScope = ref("global");
const scopeInput = ref("");
const policyWriteError = ref("");
const policyScopes = computed(() => {
  const scopes = new Map([["global", "전역"]]);
  for (const guild of guilds.value) {
    scopes.set(`guild:${guild.id}`, guild.name);
    for (const channel of guild.channels) {
      scopes.set(
        `guild:${guild.id}:channel:${channel.id}`,
        `${guild.name} / #${channel.name}`,
      );
    }
  }
  for (const item of policySettings.value) {
    if (!scopes.has(item.scope)) scopes.set(item.scope, item.scope);
  }
  if (!scopes.has(selectedScope.value))
    scopes.set(selectedScope.value, selectedScope.value);
  return [...scopes];
});
const displayedPolicy = computed(() => {
  const scope = selectedScope.value;
  const inherited =
    policySettings.value.find(
      (row) => row.scope === scope.replace(/:channel:\d+$/, ""),
    ) ?? policySettings.value.find((row) => row.scope === "global");
  return (
    policySettings.value.find((row) => row.scope === scope) ?? {
      scope,
      memory_effective: inherited?.memory_effective ?? "normal",
      memory_source: inherited ? "상속" : "기본값",
      chatlog_effective: inherited?.chatlog_effective ?? "on",
      chatlog_source: inherited ? "상속" : "기본값",
      capture_effective: inherited?.capture_effective ?? "all",
      capture_source: inherited ? "상속" : "기본값",
      memory_override: "inherit",
      chatlog_override: "inherit",
      capture_override: "inherit",
    }
  );
});
function addChannel(event: Event) {
  const field = event.target as HTMLSelectElement;
  if (field.value && !listDraft.value.includes(field.value))
    listDraft.value.push(field.value);
  field.value = "";
}
function selectScopeById() {
  const value = scopeInput.value.trim();
  if (/^guild:\d+(?::channel:\d+)?$/.test(value)) selectedScope.value = value;
  else
    policyWriteError.value =
      "guild:서버ID 또는 guild:서버ID:channel:채널ID 형식으로 입력해 주세요.";
}

const sections = [
  { id: "live", label: "즉시 적용" },
  { id: "startup", label: "재시동 후 적용", admin: true },
  { id: "policy", label: "기억·기록 정책" },
  { id: "presence", label: "Discord 상태" },
  { id: "content", label: "지침·지식", admin: true },
  { id: "history", label: "변경 이력" },
] as const;
const section = ref<(typeof sections)[number]["id"]>("live");
const hasOpenedStartup = ref(false);
const availableSections = computed(() =>
  sections.filter(
    (item) =>
      !("admin" in item) || (props.workspace && props.canManagePresence),
  ),
);
const category = ref("");
const auditLimit = ref(10);
const policyLabels = {
  memory: "기억",
  chatlog: "채팅 로그",
  capture: "수집 범위",
};
const policyValues: Record<string, string> = {
  normal: "읽기 및 저장",
  read_only: "읽기만",
  write_only: "저장만",
  off: "꺼짐",
  on: "켜짐",
  all: "모든 메시지",
  direct: "직접 호출만",
  inherit: "상속",
};
const policySources: Record<string, string> = {
  override: "직접 설정",
  global: "전역 상속",
  server: "서버에서 상속",
  default: "기본값",
};
function openSection(id: (typeof sections)[number]["id"]) {
  section.value = id;
  if (id === "startup") hasOpenedStartup.value = true;
  if (id === "presence") void store.refreshPresence();
  if (id === "policy") void store.refreshPolicySettings();
  if (id === "history") void store.refreshRuntimeConfigAuditEvents();
}
watch(availableSections, (items) => {
  if (!items.some((item) => item.id === section.value)) section.value = "live";
  if (!props.canManagePresence) hasOpenedStartup.value = false;
});
const categories = [
  {
    name: "호출과 응답",
    settings: {
      call_prefixes: "리오 호출어",
      other_bot_call_prefixes: "다른 봇 호출어",
      dm_always_reply: "DM 자동 응답",
      always_reply_channel_ids: "자동 응답 채널",
      cooldown: "응답 간격",
      output_tokens: "답변 토큰 한도",
    },
  },
  {
    name: "검색과 세계관",
    settings: {
      chat_web_search: "웹 검색",
      community_lore: "커뮤니티 자료",
      lore_tool_enabled: "세계관 검색 도구",
      lore_max_items: "세계관 자료 개수",
      lore_max_chars: "세계관 자료 글자 수",
      runtime_default_location: "기본 지역",
    },
  },
  {
    name: "기억과 대화 기록",
    settings: {
      public_memory_in_dm: "DM에서 공개 서버 기억 사용",
      external_context_policy: "외부 대화 문맥 범위",
      channel_context_chars: "최근 채널 문맥 글자 수",
      history_max_chars: "대화 기록 글자 수",
    },
  },
];
const labels: Record<string, string> = Object.assign(
  {},
  ...categories.map(({ settings }) => settings),
);
const allGroups = computed(() =>
  [
    ...categories.map(({ name, settings }) => ({
      name,
      rows: runtimeSettings.value.filter(({ key }) => key in settings),
    })),
    {
      name: "기타",
      rows: runtimeSettings.value.filter(({ key }) => !(key in labels)),
    },
  ].filter(({ rows }) => rows.length),
);
const activeCategory = computed(
  () =>
    allGroups.value.find((group) => group.name === category.value)?.name ??
    allGroups.value[0]?.name,
);
const groupedSettings = computed(() => {
  const query = search.value.trim().toLowerCase();
  if (!query)
    return allGroups.value.filter(
      (group) => group.name === activeCategory.value,
    );
  return allGroups.value
    .map((group) => ({
      ...group,
      rows: group.rows.filter((row) =>
        `${labels[row.key] ?? ""} ${row.env_name} ${row.key}`
          .toLowerCase()
          .includes(query),
      ),
    }))
    .filter(({ rows }) => rows.length);
});
function selectCategory(name: string) {
  search.value = "";
  category.value = name;
}
function settingValue(setting: (typeof runtimeSettings.value)[number]) {
  if (setting.kind === "bool") return setting.value ? "켜짐" : "꺼짐";
  if (setting.kind === "context_policy")
    return setting.value === "full" ? "채널 문맥 포함" : "리오와의 대화만";
  return setting.display_value;
}
const listDraft = ref<string[]>([]);
const newEntry = ref("");
function addEntry() {
  const value = newEntry.value.trim();
  if (value && !listDraft.value.includes(value)) listDraft.value.push(value);
  newEntry.value = "";
}
function prepareWrite() {
  if (
    editing.value?.kind === "prefixes" ||
    editing.value?.kind === "channel_ids"
  ) {
    addEntry();
    draft.value = listDraft.value.join(", ") || "none";
  }
  confirming.value = "set";
}
const confirming = ref<"set" | "reset" | null>(null);
const editingPolicy = ref<{
  policy: "memory" | "chatlog" | "capture";
  scope: string;
  value: string;
} | null>(null);
const confirmingPolicy = ref(false);

function beginEdit(setting: (typeof runtimeSettings.value)[number]) {
  editing.value = setting;
  listDraft.value = Array.isArray(setting.value)
    ? setting.value.map(String)
    : [];
  newEntry.value = "";
  draft.value =
    setting.kind === "bool"
      ? setting.value
        ? "on"
        : "off"
      : setting.display_value === "(비움)"
        ? ""
        : setting.display_value;
}
function requestReset(setting: (typeof runtimeSettings.value)[number]) {
  editing.value = setting;
  confirming.value = "reset";
}
async function confirmWrite() {
  if (!editing.value || !confirming.value) return;
  const success = await store.writeRuntimeSetting(
    editing.value.key,
    confirming.value === "reset" ? null : draft.value || "none",
  );
  confirming.value = null;
  if (success) editing.value = null;
}

function editPolicy(
  policy: "memory" | "chatlog" | "capture",
  scope: string,
  value: string,
) {
  const defaultValue = {
    memory: displayedPolicy.value.memory_effective,
    chatlog: displayedPolicy.value.chatlog_effective,
    capture: displayedPolicy.value.capture_effective,
  };
  editingPolicy.value = {
    policy,
    scope,
    value:
      scope === "global" && value === "inherit" ? defaultValue[policy] : value,
  };
}

async function confirmPolicyWrite() {
  if (!editingPolicy.value) return;
  policyWriteError.value = "";
  try {
    await store.writePolicySetting(
      editingPolicy.value.policy,
      editingPolicy.value.scope,
      editingPolicy.value.value,
    );
    editingPolicy.value = null;
  } catch (reason) {
    policyWriteError.value =
      reason instanceof Error ? reason.message : "정책을 저장하지 못했어요.";
  } finally {
    confirmingPolicy.value = false;
  }
}

function constraint(setting: (typeof runtimeSettings.value)[number]): string {
  if (setting.kind === "bool") return "on/off";
  if (setting.kind === "prefixes") return "쉼표 구분 접두어";
  if (setting.kind === "channel_ids") return "쉼표 구분 채널 ID";
  if (setting.minimum !== null || setting.maximum !== null) {
    return `${setting.minimum ?? "-∞"}–${setting.maximum ?? "∞"}`;
  }
  return setting.empty_allowed ? "비움 가능" : "문자열";
}

function guidance(setting: (typeof runtimeSettings.value)[number]): string {
  const guides: Record<string, string> = {
    call_prefixes:
      "예: 리오야, 리오 — 메시지 첫머리의 두 문구를 호출로 인식합니다.",
    dm_always_reply: "예: on — DM에서 멘션이나 접두어 없이도 응답합니다.",
    always_reply_channel_ids:
      "자동응답을 켤 서버 채널 ID를 쉼표로 구분해 입력하세요. 모두 끄려면 none을 입력하세요.",
    public_memory_in_dm:
      "예: off — DM 답변에서 서버 공개 기억을 참조하지 않습니다.",
    chat_web_search:
      "예: off — 채팅 웹 검색만 끕니다. 모델이나 API key는 바뀌지 않습니다.",
    community_lore:
      "예: off — 답변 문맥에서 community lore를 제외합니다. 데이터는 삭제하지 않습니다.",
    output_tokens: "예: 1800 — 답변 최대 길이를 조정합니다.",
    channel_context_chars:
      "예: 3000 — 최근 채널 문맥 예산을 조정합니다. 0이면 최근 문맥을 넣지 않습니다.",
    history_max_chars:
      "예: 24000 — 답변에 넣는 장기 대화 이력 문자 예산을 조정합니다.",
    lore_max_items:
      "예: 8 — 답변에 포함할 lore 항목 수를 제한합니다. 0이면 포함하지 않습니다.",
    lore_max_chars:
      "예: 5000 — 답변에 포함할 lore의 총 문자 예산을 조정합니다.",
    runtime_default_location:
      "예: 서울특별시 — 위치 생략 요청의 기본 위치입니다. none은 명시적으로 비웁니다.",
  };
  return (
    guides[setting.key] ?? "값은 Bot의 기존 runtime validation으로 확인됩니다."
  );
}

watch(
  () => props.workspace && props.canManagePresence,
  (allowed) => {
    if (allowed) {
      void api
        .getSettingsCatalog()
        .then((data) => {
          guilds.value = data;
        })
        .catch(() => {});
    } else {
      guilds.value = [];
    }
  },
  { immediate: true },
);
onMounted(() => {
  panel.value?.focus({ preventScroll: true });
  void store.refreshRuntimeSettings();
});
</script>

<template>
  <aside
    ref="panel"
    class="monitor-panel settings-panel"
    :class="{ 'is-inline': workspace }"
    tabindex="-1"
    aria-labelledby="runtime-settings-title"
    @keydown.esc="emit('close')"
  >
    <header class="monitor-panel-header">
      <div>
        <h2 id="runtime-settings-title">리오 설정</h2>
      </div>
      <button
        v-if="!workspace"
        type="button"
        class="panel-close"
        aria-label="상세 패널 닫기"
        @click="emit('close')"
      >
        ×
      </button>
    </header>
    <div class="settings-layout">
      <nav class="settings-navigation" aria-label="리오 설정 메뉴">
        <button
          v-for="item in availableSections"
          :key="item.id"
          type="button"
          :aria-pressed="section === item.id"
          @click="openSection(item.id)"
        >
          {{ item.label }}
        </button>
      </nav>
      <div class="settings-body">
        <StartupSettingsPanel
          v-if="hasOpenedStartup && canManagePresence"
          v-show="section === 'startup'"
          :guilds="guilds"
        />
        <PresencePanel
          v-if="section === 'presence'"
          :can-manage="canManagePresence ?? false"
        />
        <ConsoleContentPanel
          v-if="section === 'content' && canManagePresence"
        />
        <section
          v-if="section === 'live'"
          class="settings-section stack"
          aria-labelledby="live-settings-title"
        >
          <h3 id="live-settings-title">즉시 적용 설정</h3>
          <p v-if="runtimeSettingsError" class="inline-alert">
            설정을 읽지 못했습니다. {{ runtimeSettingsError }}
          </p>
          <p
            v-else-if="!runtimeSettings.length && !runtimeSettingsLoading"
            class="panel-footnote"
          >
            표시할 런타임 설정이 없습니다.
          </p>
          <div v-else class="settings-list" aria-label="런타임 설정 목록">
            <label class="settings-search">
              설정 이름 검색
              <input v-model="search" type="search" />
            </label>
            <nav
              v-if="allGroups.length > 1"
              class="settings-filters"
              aria-label="즉시 적용 분류"
            >
              <button
                v-for="group in allGroups"
                :key="group.name"
                type="button"
                :aria-pressed="!search.trim() && group.name === activeCategory"
                @click="selectCategory(group.name)"
              >
                {{ group.name }}
              </button>
            </nav>
            <p v-if="search && !groupedSettings.length">
              일치하는 설정이 없습니다.
            </p>
            <div
              v-for="group in groupedSettings"
              :key="group.name"
              class="settings-group"
            >
              <h4>{{ group.name }}</h4>
              <article
                v-for="setting in group.rows"
                :key="setting.key"
                class="settings-card settings-row"
              >
                <div class="setting-label">
                  <strong>{{ labels[setting.key] ?? setting.env_name }}</strong>
                  <SettingHelp
                    :label="labels[setting.key] ?? setting.env_name"
                    :text="runtimeHelp[setting.key]"
                  />
                </div>
                <output class="settings-value">{{
                  settingValue(setting)
                }}</output>
                <span
                  class="settings-source"
                  :class="`source-${setting.source}`"
                >
                  {{ setting.source === "db" ? "저장한 값" : "시작 기본값" }}
                </span>
                <div
                  v-if="!workspace || canManagePresence"
                  class="settings-actions settings-row-actions"
                >
                  <button
                    type="button"
                    :disabled="Boolean(runtimeSettingPending)"
                    :aria-label="`${labels[setting.key] ?? setting.env_name} 수정`"
                    :aria-expanded="editing?.key === setting.key && !confirming"
                    @click="
                      editing?.key === setting.key
                        ? (editing = null)
                        : beginEdit(setting)
                    "
                  >
                    수정
                  </button>
                  <button
                    v-if="setting.source === 'db'"
                    type="button"
                    :disabled="Boolean(runtimeSettingPending)"
                    :aria-label="`${labels[setting.key] ?? setting.env_name} 기본값으로`"
                    @click="requestReset(setting)"
                  >
                    기본값으로
                  </button>
                </div>
                <form
                  v-if="editing?.key === setting.key && !confirming"
                  class="settings-editor"
                  @submit.prevent="prepareWrite"
                >
                  <div class="form-field">
                    <label :for="`setting-${editing.key}`"
                      >{{ labels[editing.key] ?? editing.env_name }} 새
                      값</label
                    >
                    <select
                      v-if="editing.kind === 'bool'"
                      :id="`setting-${editing.key}`"
                      v-model="draft"
                    >
                      <option value="on">켜기</option>
                      <option value="off">끄기</option>
                    </select>
                    <select
                      v-else-if="editing.key === 'external_context_policy'"
                      :id="`setting-${editing.key}`"
                      v-model="draft"
                    >
                      <option value="bot_interactions_only">
                        리오와의 대화만
                      </option>
                      <option value="full">채널 문맥 포함</option>
                    </select>
                    <template
                      v-else-if="
                        editing.kind === 'prefixes' ||
                        editing.kind === 'channel_ids'
                      "
                    >
                      <label
                        v-if="editing.kind === 'channel_ids' && guilds.length"
                        class="form-field"
                        >채널 선택
                        <select @change="addChannel">
                          <option value="">채널 이름</option>
                          <optgroup
                            v-for="guild in guilds"
                            :key="guild.id"
                            :label="guild.name"
                          >
                            <option
                              v-for="channel in guild.channels"
                              :key="channel.id"
                              :value="channel.id"
                            >
                              #{{ channel.name }}
                            </option>
                          </optgroup>
                        </select>
                      </label>
                      <ul
                        v-if="listDraft.length"
                        class="settings-entries"
                        role="list"
                      >
                        <li v-for="(entry, index) in listDraft" :key="entry">
                          <span>{{
                            guilds
                              .flatMap((guild) => guild.channels)
                              .find((channel) => channel.id === entry)?.name ??
                            entry
                          }}</span>
                          <button
                            type="button"
                            :aria-label="`${entry} 삭제`"
                            @click="listDraft.splice(index, 1)"
                          >
                            삭제
                          </button>
                        </li>
                      </ul>
                      <div class="settings-entry-control">
                        <input
                          :id="`setting-${editing.key}`"
                          v-model="newEntry"
                          :inputmode="
                            editing.kind === 'channel_ids' ? 'numeric' : 'text'
                          "
                          @keydown.enter.prevent="addEntry"
                        />
                        <button
                          type="button"
                          :disabled="!newEntry.trim()"
                          @click="addEntry"
                        >
                          추가
                        </button>
                      </div>
                    </template>
                    <input
                      v-else-if="
                        editing.kind === 'int' || editing.kind === 'number'
                      "
                      :id="`setting-${editing.key}`"
                      :value="draft"
                      type="number"
                      required
                      :step="editing.kind === 'int' ? 1 : 'any'"
                      :min="editing.minimum ?? undefined"
                      :max="editing.maximum ?? undefined"
                      @input="draft = ($event.target as HTMLInputElement).value"
                    />
                    <input
                      v-else
                      :id="`setting-${editing.key}`"
                      v-model="draft"
                    />
                  </div>
                  <div class="settings-notes">
                    <p>
                      제약: {{ constraint(editing) }}. 적용 전 확인이
                      필요합니다.
                    </p>
                    <p>{{ guidance(editing) }}</p>
                  </div>
                  <div class="settings-actions">
                    <button type="submit">확인 단계</button
                    ><button type="button" @click="editing = null">취소</button>
                  </div>
                </form>
              </article>
            </div>
          </div>
          <p v-if="runtimeSettingResult" class="panel-footnote">
            {{ runtimeSettingResult }}
          </p>
        </section>
        <section
          v-if="section === 'policy'"
          class="settings-section stack"
          aria-labelledby="policy-settings-title"
        >
          <h3 id="policy-settings-title">기억·기록 정책</h3>
          <p>전역·서버·채널별 적용값과 상속 상태를 확인하고 바꿀 수 있어요.</p>
          <p v-if="policySettingsLoading">정책을 읽는 중입니다.</p>
          <p v-else-if="policySettingsError" class="inline-alert">
            정책을 읽지 못했습니다. {{ policySettingsError }}
          </p>
          <div v-else class="policy-list" aria-label="범위별 기억·기록 정책">
            <label class="form-field"
              >설정 범위
              <select v-model="selectedScope" @change="editingPolicy = null">
                <option
                  v-for="[id, label] in policyScopes"
                  :key="id"
                  :value="id"
                >
                  {{ label }}
                </option>
              </select>
            </label>
            <details v-if="canManagePresence">
              <summary>범위 ID로 열기</summary>
              <form class="settings-editor" @submit.prevent="selectScopeById">
                <label class="form-field"
                  >범위 ID
                  <input
                    v-model="scopeInput"
                    placeholder="guild:123:channel:456"
                /></label>
                <div class="settings-actions">
                  <button type="submit">범위 열기</button>
                </div>
              </form>
            </details>
            <p v-if="policyWriteError" class="inline-alert" role="alert">
              {{ policyWriteError }}
            </p>
            <article
              v-for="(label, key) in policyLabels"
              :key="key"
              class="settings-row settings-card"
            >
              <div class="setting-label">
                <strong>{{ label }}</strong>
                <SettingHelp :label="label" :text="policyHelp[key]" />
              </div>
              <div class="settings-value">
                {{
                  policyValues[displayedPolicy[`${key}_effective`]] ??
                  displayedPolicy[`${key}_effective`]
                }}
                <div class="settings-source">
                  {{
                    policySources[displayedPolicy[`${key}_source`]] ??
                    displayedPolicy[`${key}_source`]
                  }}
                </div>
              </div>
              <div
                v-if="!workspace || canManagePresence"
                class="settings-actions settings-row-actions"
              >
                <button
                  type="button"
                  :aria-label="`${label} 정책 수정`"
                  @click="
                    editPolicy(
                      key,
                      displayedPolicy.scope,
                      displayedPolicy[`${key}_override`],
                    )
                  "
                >
                  수정
                </button>
              </div>
            </article>
          </div>
          <form
            v-if="editingPolicy && !confirmingPolicy"
            class="settings-editor"
            @submit.prevent="confirmingPolicy = true"
          >
            <div class="form-field">
              <label for="policy-value"
                >{{ policyLabels[editingPolicy.policy] }} 설정</label
              >
              <select id="policy-value" v-model="editingPolicy.value">
                <option v-if="editingPolicy.scope !== 'global'" value="inherit">
                  상속
                </option>
                <option
                  v-for="value in editingPolicy.policy === 'memory'
                    ? ['normal', 'read_only', 'write_only', 'off']
                    : editingPolicy.policy === 'chatlog'
                      ? ['on', 'off']
                      : ['all', 'direct']"
                  :key="value"
                  :value="value"
                >
                  {{ policyValues[value] ?? value }}
                </option>
              </select>
            </div>
            <p class="panel-footnote">
              수집 범위를 바꾸면 리오가 보관하던 채널의 최근 문맥을 비워요.
            </p>
            <div class="settings-actions">
              <button type="submit">확인 단계</button
              ><button type="button" @click="editingPolicy = null">취소</button>
            </div>
          </form>
        </section>
        <section
          v-if="section === 'history'"
          class="settings-section operations-history stack"
          aria-labelledby="runtime-audit-title"
        >
          <h3 id="runtime-audit-title">설정 변경 이력</h3>
          <p v-if="runtimeConfigAuditLoading">감사 이력을 읽는 중입니다.</p>
          <p v-else-if="runtimeConfigAuditError" class="inline-alert">
            감사 이력을 읽지 못했습니다. {{ runtimeConfigAuditError }}
          </p>
          <p v-else-if="!runtimeConfigAuditEvents.length">
            기록된 런타임 설정 변경이 없습니다.
          </p>
          <ol v-else>
            <li
              v-for="event in runtimeConfigAuditEvents.slice(0, auditLimit)"
              :key="event.id"
            >
              <strong
                >{{
                  event.action === "runtime_config.reset"
                    ? "기본값 복원"
                    : "설정 변경"
                }}
                · {{ event.outcome === "success" ? "성공" : "실패" }}</strong
              >
              <span
                >{{ labels[event.target] ?? event.target }} ·
                {{
                  event.actor_kind === "discord"
                    ? "Discord"
                    : event.actor_kind === "console"
                      ? "콘솔"
                      : "시스템"
                }}</span
              >
              <time>{{ formatKst(event.occurred_at) }}</time>
            </li>
          </ol>
          <button
            v-if="auditLimit < runtimeConfigAuditEvents.length"
            type="button"
            @click="auditLimit += 10"
          >
            이전 기록 더 보기
          </button>
        </section>
      </div>
    </div>
  </aside>
  <ConfirmDialog
    :open="Boolean(confirming && editing)"
    :title="
      confirming === 'reset' ? '기본값으로 되돌릴까요?' : '설정을 적용할까요?'
    "
    :description="
      confirming === 'reset'
        ? `${editing ? (labels[editing.key] ?? editing.env_name) : ''}을 봇의 시작 기본값으로 되돌려요.`
        : `${editing ? (labels[editing.key] ?? editing.env_name) : ''}을 ${draft === 'on' ? '켜짐' : draft === 'off' ? '꺼짐' : draft}(으)로 적용해요.`
    "
    :confirm-label="runtimeSettingPending ? '적용 중…' : '적용'"
    @confirm="confirmWrite"
    @cancel="confirming = null"
  />
  <ConfirmDialog
    :open="confirmingPolicy"
    title="기억·기록 정책을 변경할까요?"
    :description="`${editingPolicy ? policyLabels[editingPolicy.policy] : ''} 정책을 ${editingPolicy ? (policyValues[editingPolicy.value] ?? editingPolicy.value) : ''}(으)로 적용해요.`"
    :confirm-label="policySettingPending ? '적용 중…' : '적용'"
    @confirm="confirmPolicyWrite"
    @cancel="confirmingPolicy = false"
  />
</template>
