<script setup lang="ts">
import { computed, onMounted, ref, useId } from "vue";
import { api } from "../../services/api";
import type { ConsoleContent, ContentKind } from "../../types/api";
import SettingHelp from "../common/SettingHelp.vue";

const fieldId = useId();
const bodyHelp: Record<ContentKind, string> = {
  instruction: "활성화하면 이 내용을 리오의 답변 지침에 추가해요.",
  world_fact: "관련 질문에 세계관 사실로 참고할 내용을 바꿔요.",
  interpretation: "관련 질문에 가능한 해석으로 참고할 내용을 바꿔요.",
};

const kind = ref<ContentKind>("instruction");
const rows = ref<ConsoleContent[]>([]);
const levels = ref<string[]>([]);
const search = ref("");
const busy = ref(false);
const error = ref("");
const editor = ref<ReturnType<typeof newItem>>();
const filtered = computed(() =>
  rows.value.filter((row) =>
    `${row.id} ${row.text ?? row.content} ${row.keywords?.join(" ") ?? ""}`
      .toLowerCase()
      .includes(search.value.trim().toLowerCase()),
  ),
);

function newItem(row?: ConsoleContent) {
  return {
    action: row ? "edit" : "add",
    identifier: row?.id ?? "",
    content: row?.text ?? row?.content ?? "",
    keywords: row?.keywords?.join(", ") ?? "",
    subjects: row?.subjects?.join(", ") ?? "",
    awareness: row?.awareness ?? "unknown",
    timeline: row?.timeline ?? "",
    enabled: row?.enabled ?? true,
  };
}

async function request(write?: ReturnType<typeof newItem>) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    if (write) {
      await api.writeConsoleContent({ ...write, kind: kind.value });
      if (write.action !== "toggle") editor.value = undefined;
    }
    const result = await api.getConsoleContent(kind.value);
    rows.value = result.items;
    levels.value = result.awareness;
  } catch (reason) {
    error.value =
      reason instanceof Error ? reason.message : "변경을 처리하지 못했어요.";
  } finally {
    busy.value = false;
  }
}

function selectKind() {
  editor.value = undefined;
  rows.value = [];
  void request();
}

onMounted(() => void request());
</script>

<template>
  <section
    class="operations-history stack"
    aria-labelledby="console-content-title"
  >
    <h3 id="console-content-title">동적 지침과 운영 지식</h3>
    <div class="settings-actions content-toolbar">
      <label class="form-field"
        >종류
        <select v-model="kind" :disabled="busy" @change="selectKind">
          <option value="instruction">동적 지침</option>
          <option value="world_fact">세계관 사실</option>
          <option value="interpretation">세계관 해석</option>
        </select>
      </label>
      <label class="form-field"
        >항목 검색 <input v-model="search" type="search"
      /></label>
      <button type="button" :disabled="busy" @click="editor = newItem()">
        항목 추가
      </button>
    </div>
    <p v-if="error" class="inline-alert" role="alert">{{ error }}</p>
    <p v-if="busy" role="status">처리 중이에요.</p>
    <form
      v-if="editor"
      class="settings-editor"
      @submit.prevent="request(editor)"
    >
      <div class="form-field">
        <div class="setting-label">
          <label :for="`${fieldId}-identifier`">항목 ID</label>
          <SettingHelp
            label="항목 ID"
            text="추가할 항목을 식별하는 이름이에요. 저장한 뒤에는 고정돼요."
          />
        </div>
        <input
          :id="`${fieldId}-identifier`"
          v-model="editor.identifier"
          required
          maxlength="64"
          :readonly="editor.action === 'edit'"
        />
      </div>
      <div class="form-field">
        <div class="setting-label">
          <label :for="`${fieldId}-content`">본문</label>
          <SettingHelp label="본문" :text="bodyHelp[kind]" />
        </div>
        <textarea
          :id="`${fieldId}-content`"
          v-model="editor.content"
          required
          rows="5"
          :maxlength="kind === 'instruction' ? 1200 : 1800"
        />
      </div>
      <template v-if="kind !== 'instruction'">
        <div class="form-field">
          <div class="setting-label">
            <label :for="`${fieldId}-keywords`">키워드 (쉼표로 구분)</label>
            <SettingHelp
              label="키워드"
              text="어떤 표현으로 질문했을 때 이 항목이 검색에 잘 잡힐지 정해요."
            />
          </div>
          <input
            :id="`${fieldId}-keywords`"
            v-model="editor.keywords"
            required
          />
        </div>
        <div class="form-field">
          <div class="setting-label">
            <label :for="`${fieldId}-subjects`">대상 (쉼표로 구분)</label>
            <SettingHelp
              label="대상"
              text="어떤 인물·장소·사건을 언급했을 때 이 항목의 검색 순위가 올라갈지 정해요."
            />
          </div>
          <input
            :id="`${fieldId}-subjects`"
            v-model="editor.subjects"
            required
          />
        </div>
        <div class="form-field">
          <div class="setting-label">
            <label :for="`${fieldId}-awareness`">리오의 인지 범위</label>
            <SettingHelp
              label="리오의 인지 범위"
              text="이 정보를 리오가 직접 아는지, 전해 들었는지 등에 맞춰 답변에 반영하게 해요."
            />
          </div>
          <select :id="`${fieldId}-awareness`" v-model="editor.awareness">
            <option v-for="level in levels" :key="level" :value="level">
              {{ level }}
            </option>
          </select>
        </div>
        <div class="form-field">
          <div class="setting-label">
            <label :for="`${fieldId}-timeline`">시점</label>
            <SettingHelp
              label="시점"
              text="이 정보가 세계관에서 어느 시점에 해당하는지 모델에 알려줘요."
            />
          </div>
          <input
            :id="`${fieldId}-timeline`"
            v-model="editor.timeline"
            maxlength="120"
          />
        </div>
      </template>
      <div class="settings-actions">
        <button type="submit" :disabled="busy">저장</button>
        <button type="button" @click="editor = undefined">취소</button>
      </div>
    </form>
    <p v-if="!busy && !error && !filtered.length">표시할 항목이 없어요.</p>
    <ul v-else class="content-list stack">
      <li v-for="row in filtered" :key="row.id" class="settings-card">
        <details>
          <summary>
            {{ row.id }} · {{ row.enabled ? "사용 중" : "꺼짐" }}
          </summary>
          <div class="stack content-entry">
            <p>{{ row.text ?? row.content }}</p>
            <div class="settings-actions">
              <button
                type="button"
                :disabled="busy"
                @click="editor = newItem(row)"
              >
                편집
              </button>
              <div class="setting-label">
                <button
                  type="button"
                  :disabled="busy"
                  @click="
                    request({
                      ...newItem(row),
                      action: 'toggle',
                      enabled: !row.enabled,
                    })
                  "
                >
                  {{ row.enabled ? "끄기" : "켜기" }}
                </button>
                <SettingHelp
                  :label="`${row.id} 사용 여부`"
                  text="끄면 저장된 항목을 유지한 채 답변 지침이나 세계관 검색에서 제외해요."
                />
              </div>
            </div>
          </div>
        </details>
      </li>
    </ul>
  </section>
</template>
