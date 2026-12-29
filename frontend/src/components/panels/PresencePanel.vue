<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useOperationsStore } from "../../stores/operations";
import {
  STATUS_LABELS,
  ACTIVITY_LABELS,
  presenceTextError,
  type PresenceConfiguration,
} from "../../domain/presence";
import { formatKst } from "../../utils/format";
import ConfirmDialog from "../common/ConfirmDialog.vue";
import SettingHelp from "../common/SettingHelp.vue";

const props = defineProps<{ canManage: boolean }>();
const store = useOperationsStore();
const { presence, presenceError, presencePending, presenceResult } =
  storeToRefs(store);
const draft = reactive<PresenceConfiguration>({
  mode: "manual",
  status: "online",
  activity_type: "playing",
  activity_text: "",
});
const dirty = ref(false);
const confirming = ref(false);
const current = computed(() => presence.value?.last_sent);
const maximum = computed(
  () => presence.value?.capabilities.text_max_length ?? 0,
);
const textError = computed(() =>
  draft.mode === "auto"
    ? null
    : presenceTextError(draft.activity_text, maximum.value),
);
const locked = computed(
  () =>
    !props.canManage ||
    presencePending.value ||
    !!presenceError.value ||
    !presence.value?.connected,
);

watch(
  () => presence.value?.configured,
  (value) => {
    if (value && !dirty.value) Object.assign(draft, value);
  },
  { immediate: true },
);

function editMode(): void {
  dirty.value = true;
  if (draft.mode === "manual" && presence.value)
    Object.assign(draft, presence.value.manual);
}

async function apply(): Promise<void> {
  confirming.value = false;
  if (locked.value || textError.value || !presence.value) return;
  const value =
    draft.mode === "auto"
      ? { ...presence.value.configured, mode: "auto" as const }
      : { ...draft, activity_text: draft.activity_text.trim() };
  // Auto is a server-owned policy; the existing validated fields satisfy the request schema.
  await store.writePresence(value);
}

function reloadDraft(): void {
  if (presence.value) Object.assign(draft, presence.value.configured);
  dirty.value = false;
}

watch(presencePending, (pending, wasPending) => {
  if (
    wasPending &&
    !pending &&
    presence.value?.operation?.state === "success" &&
    presenceResult.value?.startsWith("Discord Presence")
  )
    reloadDraft();
});
</script>

<template>
  <section
    class="operations-history presence-panel stack"
    aria-labelledby="presence-title"
  >
    <h3 id="presence-title">Discord 상태 표시</h3>
    <p v-if="presenceError" class="inline-alert">
      {{ presence ? "STALE · " : "UNAVAILABLE · " }}{{ presenceError }}
    </p>
    <p v-if="!presence">Discord 상태를 불러오는 중이에요.</p>
    <template v-else>
      <p class="presence-current">
        <span
          v-if="current"
          class="presence-dot"
          :class="`presence-${current.status}`"
          aria-hidden="true"
          >●</span
        >
        <strong>{{
          current ? STATUS_LABELS[current.status] : "아직 전송되지 않음"
        }}</strong>
        <span v-if="current"
          >{{ ACTIVITY_LABELS[current.activity_type] }}
          {{ current.activity_text }}</span
        >
      </p>
      <p class="panel-footnote">
        {{
          presence.connected
            ? "Discord 연결됨"
            : "Discord 연결 끊김 · 마지막 전송 기록"
        }}
        /
        {{
          presence.apply_state === "sent"
            ? "전송 완료"
            : presence.apply_state === "unknown"
              ? "적용 불확실 · 복구 중"
              : presence.apply_state === "pending"
                ? "재적용 대기"
                : "현재 적용 확인 불가"
        }}
        /
        {{ presence.configured.mode.toUpperCase() }}
        <br />LAST SENT /
        {{
          formatKst(
            presence.last_sent_at ? new Date(presence.last_sent_at) : null,
          )
        }}
      </p>
      <p v-if="!canManage" class="panel-footnote">
        변경하려면 Discord 관리자 로그인이 필요합니다.
      </p>
      <form
        class="settings-editor"
        @submit.prevent="confirming = true"
        @input="dirty = true"
      >
        <div class="form-field">
          <div class="setting-label">
            <label for="presence-mode">상태 설정 방식</label>
            <SettingHelp
              label="상태 설정 방식"
              text="Auto는 온라인 상태와 ‘대기 중’ 활동을 표시하고, Manual은 직접 지정한 상태와 활동을 표시해요."
            />
          </div>
          <select
            id="presence-mode"
            v-model="draft.mode"
            :disabled="locked"
            @change="editMode"
          >
            <option value="auto">Auto</option>
            <option value="manual">Manual</option>
          </select>
        </div>
        <p v-if="draft.mode === 'auto'" class="panel-footnote">
          Auto는 Online / Playing 대기 중을 적용합니다. 작업별 자동 규칙은 후속
          지원 예정입니다.
        </p>
        <template v-else>
          <div class="form-field">
            <div class="setting-label">
              <label for="presence-status">접속 상태</label>
              <SettingHelp
                label="접속 상태"
                text="Discord에서 리오가 온라인, 자리 비움, 방해 금지, 오프라인 표시 중 어떤 상태로 보일지 정해요."
              />
            </div>
            <select
              id="presence-status"
              v-model="draft.status"
              :disabled="locked"
            >
              <option
                v-for="status in presence.capabilities.statuses"
                :key="status"
                :value="status"
              >
                {{ STATUS_LABELS[status] }}
              </option>
            </select>
          </div>
          <div class="form-field">
            <div class="setting-label">
              <label for="presence-activity">활동 유형</label>
              <SettingHelp
                label="활동 유형"
                text="활동 문구 앞에 ‘플레이 중’, ‘시청 중’, ‘듣는 중’ 중 무엇을 표시할지 정해요."
              />
            </div>
            <select
              id="presence-activity"
              v-model="draft.activity_type"
              :disabled="locked"
            >
              <option
                v-for="activity in presence.capabilities.activity_types"
                :key="activity"
                :value="activity"
              >
                {{ ACTIVITY_LABELS[activity] }}
              </option>
            </select>
          </div>
          <div class="form-field">
            <div class="setting-label">
              <label for="presence-text">활동 문구</label>
              <SettingHelp
                label="활동 문구"
                text="Discord 프로필에 표시할 활동 내용을 바꿔요."
              />
            </div>
            <input
              id="presence-text"
              v-model="draft.activity_text"
              :disabled="locked"
              :aria-invalid="!!textError"
              aria-describedby="presence-text-help"
              placeholder="코드 수정 중"
            />
            <small id="presence-text-help">{{
              textError ??
              `${Array.from(draft.activity_text.trim()).length} / ${maximum}자`
            }}</small>
          </div>
        </template>
        <p class="panel-footnote">
          Manual은 재시작 후에도 유지됩니다. Invisible은 오프라인으로 표시되며
          Bot은 계속 동작합니다. Streaming은 현재 지원하지 않습니다.
        </p>
        <div class="settings-actions">
          <button type="submit" :disabled="locked || !!textError">
            {{ presencePending ? "적용 확인 중…" : "적용" }}
          </button>
          <button
            type="button"
            :disabled="presencePending"
            @click="reloadDraft"
          >
            입력 되돌리기
          </button>
        </div>
      </form>
      <p v-if="presenceResult" role="status" aria-live="polite">
        {{ presenceResult }}
      </p>
      <p
        v-else-if="presence.operation?.error"
        class="inline-alert"
        role="status"
      >
        {{ presence.operation.error }}
      </p>
      <details v-if="presence.audit.length">
        <summary>상태 변경 이력</summary>
        <ol>
          <li v-for="event in presence.audit" :key="event.request_id">
            {{ event.actor_id }} · {{ event.outcome }} ·
            {{ formatKst(new Date(event.occurred_at)) }}
          </li>
        </ol>
      </details>
    </template>
    <button
      type="button"
      :disabled="presencePending"
      @click="store.refreshPresence"
    >
      현재 상태 다시 조회
    </button>
    <ConfirmDialog
      :open="confirming"
      title="Discord 상태 변경"
      :description="
        draft.mode === 'auto'
          ? 'Online / Playing 대기 중 기본 정책으로 전환합니다.'
          : `${STATUS_LABELS[draft.status]} / ${ACTIVITY_LABELS[draft.activity_type]} ${draft.activity_text.trim()}을 적용하고 재시작 후에도 유지합니다.`
      "
      confirm-label="적용"
      @confirm="apply"
      @cancel="confirming = false"
    />
  </section>
</template>
