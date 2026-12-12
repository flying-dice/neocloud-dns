<script>
  /** The server's coloured dot; the sentence beside it always says the same (story 001). */
  let { tone } = $props();
</script>

<span class="ui-list-state" data-tone={tone} aria-hidden="true">
  <ui-image-view image="circle.fill" point-size="8" tint-color="currentColor"></ui-image-view>
</span>
