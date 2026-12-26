export const endpoint =
  "https://ep-spring-lake-brlsdols.neonauth.c-6.ap-southeast-1.aws.neon.tech/neondb/auth";
export const count = 8;
export const validLesson = (i) => Number.isInteger(i) && i >= 0 && i < count;
