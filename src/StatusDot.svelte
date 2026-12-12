<script>
  /** The server's coloured dot; the sentence beside it always says the same (story 001). */
  let { tone } = $props();

  // The card's dot is the bright system green (#34c759), which is 2.0:1 on the sidebar. This is the closest green that
  // keeps 3:1 there, on a row's white and on the selected wash; dark mode takes the dark system green (requirements/designs/approved.md).
  const ANSWERING = 'light-dark(#009a41, #30d158)';
</script>

<span class="ui-list-state" data-tone={tone} aria-hidden="true">
  <ui-image-view image="circle.fill" point-size="8" tint-color={tone === 'green' ? ANSWERING : 'currentColor'}></ui-image-view>
</span>
