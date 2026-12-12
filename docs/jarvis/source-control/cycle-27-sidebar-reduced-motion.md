# Cycle 27: honor reduced motion in sidebar navigation

Sources: [MotionConfig implementation (MIT)](https://github.com/motiondivision/motion/blob/e8b778f696cc243e930c4030bce1367a9849ed44/packages/framer-motion/src/components/MotionConfig/index.tsx) and [MotionConfig documentation](https://motion.dev/docs/react-motion-config).
The sidebar's existing Motion animations now use its `user` policy. On a
device with reduced motion enabled, Motion suppresses transform/layout
animations in that subtree; opacity transitions and separate CSS styles are
not disabled by this policy. No package or layout markup was added.

A regression checks that both the rail and sidebar content are inside the
policy. The Vitest and device-level preference checks remain unrun under
the GitHub-only boundary and existing workflows.
