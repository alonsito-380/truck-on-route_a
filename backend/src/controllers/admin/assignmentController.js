import * as assignmentService from '../../services/assignments/assignmentService.js';

/** PUT /admin/routes/:id/assignment: creates the assignment or replaces the current one. */
export async function put(req, res) {
  const { truckId, driverId } = req.valid.body;
  const assignment = await assignmentService.assign(
    req.valid.params.id,
    truckId,
    driverId,
    req.user.id,
  );
  return res.json(assignment);
}

export async function remove(req, res) {
  await assignmentService.unassign(req.valid.params.id, req.user.id);
  return res.status(204).end();
}
