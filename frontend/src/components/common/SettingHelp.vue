<script setup lang="ts">
import { nextTick, onUnmounted, ref, useId, watch } from "vue";

defineProps<{ label: string; text?: string }>();

const id = useId();
const trigger = ref<HTMLButtonElement>();
const tooltip = ref<HTMLElement>();
const open = ref(false);
const position = ref({ left: "0px", top: "0px" });
let pinned = false;
let focused = false;
let hideTimer: ReturnType<typeof setTimeout> | undefined;

function show() {
  clearTimeout(hideTimer);
  open.value = true;
}

function dismiss() {
  clearTimeout(hideTimer);
  pinned = false;
  open.value = false;
}

function scheduleHide() {
  clearTimeout(hideTimer);
  if (!pinned && !focused) hideTimer = setTimeout(dismiss, 150);
}

function hover(event: PointerEvent) {
  if (event.pointerType !== "touch") show();
}

function focus(event: FocusEvent) {
  focused = (event.currentTarget as HTMLElement).matches(":focus-visible");
  if (focused) show();
}

function blur() {
  focused = false;
  dismiss();
}

function toggle() {
  if (pinned) {
    dismiss();
  } else {
    pinned = true;
    show();
  }
}

function place() {
  if (!trigger.value || !tooltip.value) return;
  const anchor = trigger.value.getBoundingClientRect();
  const { width, height } = tooltip.value.getBoundingClientRect();
  const margin = 8;
  const viewport = document.documentElement;
  const left = Math.min(anchor.left, viewport.clientWidth - width - margin);
  const top =
    anchor.bottom + height + margin <= viewport.clientHeight - margin
      ? anchor.bottom + margin
      : anchor.top - height - margin;
  position.value = {
    left: `${Math.max(margin, left)}px`,
    top: `${Math.max(margin, top)}px`,
  };
}

function onEscape(event: KeyboardEvent) {
  if (event.key !== "Escape") return;
  event.stopPropagation();
  dismiss();
}

function onOutsidePress(event: PointerEvent) {
  const target = event.target as Node;
  if (!trigger.value?.contains(target) && !tooltip.value?.contains(target)) {
    dismiss();
  }
}

watch(open, (visible, _, onCleanup) => {
  if (!visible) return;
  void nextTick(place);
  document.addEventListener("keydown", onEscape, true);
  document.addEventListener("pointerdown", onOutsidePress);
  window.addEventListener("scroll", dismiss, true);
  window.addEventListener("resize", dismiss);
  onCleanup(() => {
    document.removeEventListener("keydown", onEscape, true);
    document.removeEventListener("pointerdown", onOutsidePress);
    window.removeEventListener("scroll", dismiss, true);
    window.removeEventListener("resize", dismiss);
  });
});

onUnmounted(() => clearTimeout(hideTimer));
</script>

<template>
  <button
    v-if="text"
    ref="trigger"
    class="setting-help"
    type="button"
    :aria-label="`${label} 도움말`"
    :aria-describedby="id"
    @pointerenter="hover"
    @pointerleave="scheduleHide"
    @focus="focus"
    @blur="blur"
    @click="toggle"
  >
    <i aria-hidden="true">?</i>
  </button>
  <Teleport v-if="text" to="body">
    <span
      v-show="open"
      :id="id"
      ref="tooltip"
      class="setting-help-tooltip"
      role="tooltip"
      :style="position"
      @pointerenter="show"
      @pointerleave="scheduleHide"
      >{{ text }}</span
    >
  </Teleport>
</template>

<style scoped>
button.setting-help {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 1.5rem;
  height: 1.5rem;
  min-height: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--muted);
}

.setting-help i {
  display: grid;
  place-items: center;
  width: 1rem;
  height: 1rem;
  border: 1px solid currentColor;
  border-radius: 50%;
  font: 700 0.68rem/1 var(--font-ui);
}

button.setting-help:hover,
button.setting-help:focus-visible {
  color: var(--accent);
}

.setting-help-tooltip {
  position: fixed;
  z-index: 1000;
  width: max-content;
  max-width: min(19rem, calc(100vw - 16px));
  padding: 0.55rem 0.75rem;
  border: 1px solid var(--line-strong);
  border-radius: 0.35rem;
  background: var(--surface-strong);
  box-shadow: 0 0.4rem 1rem var(--shadow);
  color: var(--ink);
  font: 400 0.85rem/1.5 var(--font-ui);
  overflow-wrap: anywhere;
}
</style>
