import * as helpModel from '../models/helpModel.js';

/** Published FAQs in order (FR-038). */
export async function faqs(_req, res) {
  const list = await helpModel.listFaqs();
  return res.json(
    list.map(({ id, question, answer, position }) => ({ id, question, answer, position })),
  );
}

/** Phone and email of the cleaning service, or null if the admin has not set them. */
export async function contact(_req, res) {
  return res.json(await helpModel.findContact());
}
