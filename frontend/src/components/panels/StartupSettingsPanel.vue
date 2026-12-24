<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { api } from "../../services/api";
import type {
  SettingsGuild,
  StartupField,
  StartupSettings,
  StartupValue,
} from "../../types/api";
import ConfirmDialog from "../common/ConfirmDialog.vue";

defineProps<{ guilds: SettingsGuild[] }>();

const sample = ref("");
const sampleResult = ref("");
const routeNames: Record<string, string> = {
  local: "장소 검색",
  web: "외부 정보",
  local_lore: "세계관 자료",
  local_then_web: "세계관 자료 및 외부 확인",
  memory: "기억",
  clock: "현재 시각",
  general: "일반 답변",
};
const form = ref<HTMLFormElement>();
const snapshot = ref<StartupSettings>();
const credentials = ref<Record<string, string | null>>({});
const changes = ref<Record<string, StartupValue | null>>({});
const busy = ref(false);
const error = ref("");
const search = ref("");
const confirming = ref<"apply" | "discard" | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
let closed = false;
let applyRequest: { revision: string; id: string } | undefined;

const confirmationSummary = computed(() => {
  const items = fields.value.flatMap((field) => {
    const value = draft(field);
    if (!(field.key in changes.value) && value === field.current) return [];
    return field.kind === "multiline"
      ? [`${field.label} 본문`]
      : [
          `${field.label} (${visible(field.current).slice(0, 40)} → ${visible(value).slice(0, 40)})`,
        ];
  });
  for (const item of snapshot.value?.credentials ?? []) {
    if (item.changed || item.provider in credentials.value)
      items.push(`${item.provider} 키`);
  }
  return items.join(", ");
});

const working = computed(() =>
  ["applying", "recovering"].includes(snapshot.value?.operation?.state ?? ""),
);
const dirty = computed(
  () =>
    Object.keys(changes.value).length + Object.keys(credentials.value).length >
    0,
);
const fields = computed(
  () => snapshot.value?.groups.flatMap((group) => group.fields) ?? [],
);
const awaiting = computed(() =>
  fields.value.filter((field) => field.current !== field.saved),
);
const groups = computed(() => {
  const query = search.value.trim().toLowerCase();
  return (snapshot.value?.groups ?? [])
    .map((group) => ({
      name: group.name,
      fields: group.fields.filter((field) =>
        `${group.name} ${field.label} ${field.key}`
          .toLowerCase()
          .includes(query),
      ),
    }))
    .filter((group) => group.fields.length);
});
const status = computed(() => {
  switch (snapshot.value?.operation?.state) {
    case "applying":
      return "재시동을 요청했어요. 새 설정으로 Discord 연결을 기다리는 중이에요.";
    case "recovering":
      return "새 설정으로 연결하지 못했어요. 이전 설정으로 복구 중이에요.";
    case "applied":
      return "Discord에 연결했고 새 설정의 적용을 확인했어요.";
    case "recovered":
      return "이전 설정으로 복구했어요. 저장한 값을 수정하거나 재시도할 수 있어요.";
    case "recovery_failed":
      return "이전 설정으로의 복구를 확인하지 못했어요. 서비스 상태를 확인해 주세요.";
    default:
      return "";
  }
});

function visible(value: StartupValue) {
  if (typeof value === "boolean") return value ? "켜짐" : "꺼짐";
  return value === "" ? "비움" : String(value).trim();
}

function draft(field: StartupField) {
  if (field.key in changes.value)
    return changes.value[field.key] ?? field.default;
  return field.saved;
}

function edit(key: string, value: StartupValue | null) {
  changes.value = { ...changes.value, [key]: value };
}

function report(reason: unknown) {
  error.value =
    reason instanceof Error ? reason.message : "요청을 처리하지 못했어요.";
}

function scheduleRefresh() {
  clearTimeout(timer);
  if (!closed && working.value)
    timer = setTimeout(() => void refresh(true), 2000);
}

async function refresh(background = false) {
  if (!background) busy.value = true;
  try {
    snapshot.value = await api.getStartupSettings();
    if (
      applyRequest &&
      snapshot.value.operation?.request_id === applyRequest.id
    ) {
      applyRequest = undefined;
    }
    error.value = "";
  } catch (reason) {
    report(reason);
  } finally {
    if (!background) busy.value = false;
    scheduleRefresh();
  }
}

async function save(): Promise<StartupSettings | undefined> {
  const current = snapshot.value;
  if (!current || !dirty.value) return current;
  snapshot.value = await api.saveStartupSettings(
    current.saved_revision,
    changes.value,
    credentials.value,
  );
  changes.value = {};
  credentials.value = {};
  return snapshot.value;
}

async function submit(apply = false) {
  if (busy.value || working.value) return;
  busy.value = true;
  error.value = "";
  try {
    const saved = await save();
    if (apply && saved?.saved_revision) {
      const revision = saved.saved_revision;
      if (applyRequest?.revision !== revision) {
        applyRequest = { revision, id: crypto.randomUUID() };
      }
      snapshot.value = await api.applyStartupSettings(
        revision,
        applyRequest.id,
      );
      applyRequest = undefined;
    }
  } catch (reason) {
    if (applyRequest) {
      // Reuse this request ID on an explicit retry if the acceptance response was lost.
      void refresh(true);
    }
    report(reason);
  } finally {
    busy.value = false;
    confirming.value = null;
    scheduleRefresh();
  }
}

async function discardSaved() {
  if (!snapshot.value?.saved_revision || busy.value || working.value) return;
  busy.value = true;
  error.value = "";
  try {
    snapshot.value = await api.saveStartupSettings(
      snapshot.value.saved_revision,
      {},
      {},
      true,
    );
    changes.value = {};
    credentials.value = {};
  } catch (reason) {
    report(reason);
  } finally {
    busy.value = false;
    confirming.value = null;
  }
}

function addGuild(field: StartupField, event: Event) {
  const selection = event.target as HTMLSelectElement;
  const ids = new Set(
    String(draft(field))
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
  );
  if (selection.value) ids.add(selection.value);
  edit(field.key, [...ids].join(", "));
  selection.value = "";
}

async function preview() {
  sampleResult.value = "";
  try {
    const keys = new Set(
      snapshot.value?.groups
        .find((group) => group.name === "호출과 검색 조건")
        ?.fields.map((field) => field.key),
    );
    const rules = Object.fromEntries(
      Object.entries(changes.value).filter(([key]) => keys.has(key)),
    );
    const result = await api.previewStartupSettings(sample.value, rules);
    sampleResult.value = `${routeNames[result.route] ?? result.route} · 웹 검색 ${result.search === "none" ? "사용 안 함" : "사용 가능"}`;
  } catch (reason) {
    sampleResult.value =
      reason instanceof Error
        ? reason.message
        : "검색 조건을 확인하지 못했어요.";
  }
}

function editCredential(provider: string, value: string) {
  if (value) credentials.value[provider] = value;
  else delete credentials.value[provider];
}

onMounted(() => void refresh());
onUnmounted(() => {
  closed = true;
  clearTimeout(timer);
});
</script>

<template>
  <section class="panel-content stack" aria-labelledby="startup-title">
    <h3 id="startup-title">재시동 후 적용</h3>
    <p v-if="status" role="status">{{ status }}</p>
    <p v-if="error" class="inline-alert" role="alert">{{ error }}</p>
    <p v-if="busy && !snapshot">설정을 불러오는 중이에요.</p>
    <button v-if="!snapshot && !busy" type="button" @click="refresh()">
      다시 불러오기
    </button>

    <form
      v-if="snapshot"
      ref="form"
      class="startup-settings stack"
      @submit.prevent="submit()"
    >
      <div class="startup-actions">
        <p v-if="snapshot.saved_revision" role="status">
          재시동 대기
          {{
            awaiting.length +
            snapshot.credentials.filter((item) => item.changed).length
          }}개<span v-if="awaiting.length">
            · {{ awaiting.map((field) => field.label).join(", ") }}</span
          >
        </p>
        <div class="settings-actions">
          <button type="submit" :disabled="busy || working || !dirty">
            변경사항 저장
          </button>
          <button
            type="submit"
            :disabled="busy || working || (!dirty && !snapshot.saved_revision)"
            @click.prevent="form?.reportValidity() && (confirming = 'apply')"
          >
            {{ dirty ? "저장하고 리오 재시동" : "지금 재시동" }}
          </button>
          <button
            type="button"
            :disabled="busy || working || !dirty"
            @click="
              changes = {};
              credentials = {};
            "
          >
            편집 취소
          </button>
          <button
            type="button"
            :disabled="busy || working || dirty"
            @click="refresh()"
          >
            다시 불러오기
          </button>
          <button
            v-if="snapshot.saved_revision"
            type="button"
            :disabled="busy || working"
            @click="confirming = 'discard'"
          >
            저장된 변경 취소
          </button>
        </div>
      </div>
      <label class="settings-search">
        재시동 설정 검색
        <input v-model="search" type="search" />
      </label>
      <p v-if="!groups.length">일치하는 설정이 없어요.</p>
      <fieldset
        v-for="group in groups"
        :key="group.name"
        :disabled="busy || working"
        class="startup-group"
      >
        <legend>{{ group.name }}</legend>
        <div v-if="group.name === '호출과 검색 조건'" class="startup-field">
          <label for="routing-sample">검색 조건 시험 메시지</label>
          <input
            id="routing-sample"
            v-model="sample"
            maxlength="2000"
            @keydown.enter.prevent="preview"
          />
          <button type="button" :disabled="!sample.trim()" @click="preview">
            분류 확인
          </button>
          <output v-if="sampleResult">{{ sampleResult }}</output>
        </div>
        <article
          v-for="field in group.fields"
          :key="field.key"
          class="startup-field"
        >
          <label :for="`startup-${field.key}`">{{ field.label }}</label>
          <dl class="startup-values">
            <div>
              <dt>현재 적용값</dt>
              <dd>{{ visible(field.current) }}</dd>
            </div>
            <div>
              <dt>재시동 후 적용값</dt>
              <dd>{{ visible(field.saved) }}</dd>
            </div>
          </dl>
          <textarea
            v-if="field.kind === 'multiline'"
            :id="`startup-${field.key}`"
            :value="String(draft(field))"
            :disabled="
              field.key === 'bot_admin_ids' && !snapshot.can_manage_sensitive
            "
            :maxlength="field.maximum ?? undefined"
            rows="5"
            required
            @input="
              edit(field.key, ($event.target as HTMLTextAreaElement).value)
            "
          />
          <select
            v-else-if="field.options.length"
            :id="`startup-${field.key}`"
            :value="String(draft(field))"
            @change="
              edit(field.key, ($event.target as HTMLSelectElement).value)
            "
          >
            <option
              v-for="option in field.options"
              :key="option"
              :value="option"
            >
              {{ option }}
            </option>
          </select>
          <select
            v-else-if="field.kind === 'bool'"
            :id="`startup-${field.key}`"
            :value="String(draft(field))"
            @change="
              edit(
                field.key,
                ($event.target as HTMLSelectElement).value === 'true',
              )
            "
          >
            <option value="true">켜기</option>
            <option value="false">끄기</option>
          </select>
          <input
            v-else-if="field.kind === 'int' || field.kind === 'number'"
            :id="`startup-${field.key}`"
            :value="String(draft(field))"
            type="number"
            required
            :step="field.kind === 'int' ? 1 : 'any'"
            :min="field.minimum ?? undefined"
            :max="field.maximum ?? undefined"
            @input="
              edit(field.key, ($event.target as HTMLInputElement).valueAsNumber)
            "
          />
          <input
            v-else
            :id="`startup-${field.key}`"
            :value="String(draft(field))"
            :disabled="
              field.key === 'bot_admin_ids' && !snapshot.can_manage_sensitive
            "
            :maxlength="field.maximum ?? undefined"
            :required="field.kind === 'text'"
            @input="edit(field.key, ($event.target as HTMLInputElement).value)"
          />
          <label v-if="field.key === 'allowed_guild_ids' && guilds.length">
            서버 이름으로 추가
            <select @change="addGuild(field, $event)">
              <option value="">서버 선택</option>
              <option v-for="guild in guilds" :key="guild.id" :value="guild.id">
                {{ guild.name }}
              </option>
            </select>
          </label>
          <button
            type="button"
            :disabled="
              field.key === 'bot_admin_ids' && !snapshot.can_manage_sensitive
            "
            @click="edit(field.key, null)"
          >
            기본값으로
          </button>
        </article>
      </fieldset>
      <fieldset
        v-if="snapshot.credentials.length"
        :disabled="busy || working"
        class="startup-group"
      >
        <legend>제공자 키</legend>
        <p>
          배포 관리자가 새 키를 등록할 수 있어요. 저장된 키는 표시하지 않아요.
        </p>
        <article
          v-for="item in snapshot.credentials"
          :key="item.provider"
          class="startup-field"
        >
          <label :for="`credential-${item.provider}`"
            >{{ item.provider }} 새 API 키</label
          >
          <output
            >현재 {{ item.current ? "등록됨" : "미등록" }} / 재시동 후
            {{ item.saved ? "등록됨" : "미등록" }}
            {{ item.changed ? "· 변경 대기" : "" }}</output
          >
          <input
            :id="`credential-${item.provider}`"
            :disabled="!snapshot.can_manage_sensitive"
            type="password"
            autocomplete="new-password"
            :value="credentials[item.provider] ?? ''"
            maxlength="1024"
            @input="
              editCredential(
                item.provider,
                ($event.target as HTMLInputElement).value,
              )
            "
          />
          <button type="button" @click="credentials[item.provider] = null">
            배포 기본 키로
          </button>
          <small v-if="item.provider in credentials">{{
            credentials[item.provider] === null
              ? "배포 기본 키로 변경"
              : "새 키로 변경"
          }}</small>
        </article>
      </fieldset>
    </form>
    <ConfirmDialog
      :open="confirming === 'discard'"
      title="재시동 대기 변경을 취소할까요?"
      description="현재 적용 중인 설정을 계속 사용합니다."
      confirm-label="변경 취소"
      @cancel="confirming = null"
      @confirm="discardSaved"
    />
    <ConfirmDialog
      :open="confirming === 'apply'"
      title="설정을 적용하고 리오를 재시동할까요?"
      :description="`적용할 설정 · ${confirmationSummary}. 리오가 잠시 응답을 멈춥니다.`"
      confirm-label="재시동"
      @cancel="confirming = null"
      @confirm="submit(true)"
    />
  </section>
</template>

<style scoped>
.startup-actions {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 0.5rem;
  background: var(--panel-bg, #18212b);
}
.startup-group {
  min-width: 0;
  border: 1px solid currentColor;
  padding: 1rem;
}
.startup-field {
  display: grid;
  gap: 0.5rem;
  padding: 0.75rem 0;
  min-width: 0;
}
.startup-field + .startup-field {
  border-top: 1px solid currentColor;
}
.startup-field > label {
  font-weight: 600;
}
.startup-field input,
.startup-field textarea,
.startup-field select {
  width: 100%;
}
.startup-field button {
  justify-self: start;
}
.startup-values {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
  gap: 0.75rem;
  margin: 0;
}
.startup-values dd {
  margin: 0;
  max-height: 8rem;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
