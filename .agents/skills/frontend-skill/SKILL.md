---
name: frontend-skill
description: Design visually distinctive landing pages, websites, apps, prototypes, demos, and game interfaces with thoughtful composition, imagery, content, and motion.
---

# Frontend skill

Use this guidance when visual direction and interaction quality are central to the task. Respect the user's brief and the existing design system; use the project brand skill for Accountable UI work.

Source: [Designing delightful frontends with GPT-5.4](https://developers.openai.com/blog/designing-delightful-frontends-with-gpt-5-4#bringing-it-all-together-with-the-frontend-skill).

## Plan the experience

Before implementation, articulate a visual direction describing mood, materials, and energy; outline the content from introduction through supporting detail and final action; and identify two or three purposeful motion ideas. Give each section a distinct purpose, central visual, and takeaway or action.

Work from the overall composition. Favor a strong, expansive visual anchor, recognizable branding, concise copy, generous spacing, clear alignment, deliberate scale and cropping, and strong contrast. Generally limit typography to two families and use one accent color. Prefer open layouts, dividers, lists, and media over decorative cards. Make the first screen legible as a single composition.

## Landing pages

A useful starting sequence is an introductory hero with brand, promise, action and visual; a concrete supporting benefit or proof point; deeper product, workflow or story content; and a final action.

Keep the hero unified. For branded full-bleed designs, extend the visual to the viewport edges without a shared outer gutter or max-width container; constrain the inner copy and actions instead. Establish a clear order from brand to headline, supporting text and action. Avoid hero cards, statistics, logo grids, clusters of pills and floating dashboard elements unless the brief warrants them. Keep headlines short and mobile-readable, place copy over a quiet part of the image, and ensure text contrast and tap targets are clear. A strong hero should depend on its image and remain recognizably branded even without navigation.

Count fixed or sticky headers as part of the first-screen space. When sizing a hero to the viewport, account for persistent header height or overlay the header so the combined content fits common desktop and mobile screens.

## Applications

Use a restrained workspace with clear surface hierarchy, readable information density, strong typography and spacing, limited color, and minimal decoration. Organize around the main workspace, navigation, optional contextual detail or inspector, and a clear accent for actions or state. Avoid mosaics of dashboard cards, heavy borders around every area, decorative gradients in routine UI, competing accents, and icons that do not aid scanning. Remove panel styling when ordinary layout communicates the same structure. Use cards when they support an actual interaction.

## Images and copy

Choose images that communicate the product, place, setting or story. For brand, venue, editorial and lifestyle work, favor a compelling realistic image and contextual photography over abstract decoration or artificial 3D objects. Crop for a calm area behind text. Avoid images with competing embedded text or logos, and avoid generating imagery with interface frames, panels or cards baked in. Use separate images for distinct moments rather than a collage. Texture alone is not a sufficient primary visual.

Write concise, concrete product copy. Let headlines carry meaning, keep supporting sentences short, remove repetition, and ensure each section explains, substantiates, deepens or prompts action. Do not expose prompt instructions or design commentary in the interface. Trim copy wherever doing so improves clarity.

For dashboards, administration and operational tools, prioritize orientation, current state and actions. Begin with the working content, such as metrics, filters, tables or task context; add a hero only when requested. Use literal headings and explain scope, behavior, freshness or decision value briefly. Avoid advertising language and remove sections that do not help users operate, monitor or decide. Headings, labels and numbers should make the page understandable at a glance.

## Motion

For visually led work, aim for two or three intentional effects, such as a hero entrance, a scroll or depth effect, and a hover, reveal or layout transition that clarifies interaction. When available, Framer Motion can support reveals, shared layout transitions, scroll effects, sticky narratives, purposeful carousels and the appearance of menus, drawers or dialogs. Motion should be perceptible, smooth on mobile, quick, restrained and consistent; remove effects that serve only as ornament.

## Review

- Keep one dominant idea per section and avoid excess small UI devices.
- Avoid boxed heroes when full bleed is requested, and avoid split heroes unless the text has a calm, coherent area.
- Do not let headlines overshadow the brand on branded pages; avoid filler, needless typefaces and extra accent colors.
- Check for generic card grids, weak branding, missing actions, busy image backgrounds, repetitive sections, purposeless carousels and stacked cards in app layouts.
- Verify that the brand is recognizable, a strong visual anchor exists, headings communicate the page, each section has a job, cards earn their place, and motion adds hierarchy or atmosphere. The design should remain strong without decorative shadows.
