export function getNewProgressMilestone(previousProgress, progress) {
  const previousMilestone = Math.floor(previousProgress / 25) * 25;
  const currentMilestone = Math.floor(progress / 25) * 25;
  return currentMilestone > previousMilestone ? currentMilestone : 0;
}
