<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { api } from "../../services/api";
import type { ConsoleContent, ContentKind } from "../../types/api";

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
      <label class="form-field"
        >항목 ID
        <input
          v-model="editor.identifier"
          required
          maxlength="64"
          :readonly="editor.action === 'edit'"
      /></label>
      <label class="form-field"
        >본문
        <textarea
          v-model="editor.content"
          required
          rows="5"
          :maxlength="kind === 'instruction' ? 1200 : 1800"
        />
      </label>
      <template v-if="kind !== 'instruction'">
        <label class="form-field"
          >키워드 (쉼표로 구분) <input v-model="editor.keywords" required
        /></label>
        <label class="form-field"
          >대상 (쉼표로 구분) <input v-model="editor.subjects" required
        /></label>
        <label class="form-field"
          >리오의 인지 범위
          <select v-model="editor.awareness">
            <option v-for="level in levels" :key="level" :value="level">
              {{ level }}
            </option>
          </select>
        </label>
        <label class="form-field"
          >시점 <input v-model="editor.timeline" maxlength="120"
        /></label>
      </template>
      <div>
        <button type="submit" :disabled="busy">저장</button>
        <button type="button" @click="editor = undefined">취소</button>
      </div>
    </form>
    <p v-if="!busy && !error && !filtered.length">표시할 항목이 없어요.</p>
    <ul v-else class="content-list stack">
      <li v-for="row in filtered" :key="row.id">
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
            </div>
          </div>
        </details>
      </li>
    </ul>
  </section>
</template>
