import { Router } from "express";
import SpaceController from "../controllers/space.controller.js";
import { verifyAccessToken } from "../middleware/auth.middleware.js";

const router: Router = Router();
const spaceController = new SpaceController();

router.post(
  "/",
  verifyAccessToken,
  spaceController.createSpace.bind(spaceController),
);
router.get(
  "/:id",
  verifyAccessToken,
  spaceController.getSpace.bind(spaceController),
);
router.get(
  "/",
  verifyAccessToken,
  spaceController.getAllSpaces.bind(spaceController),
);
router.delete(
  "/:id",
  verifyAccessToken,
  spaceController.deleteSpace.bind(spaceController),
);
router.put(
  "/:id",
  verifyAccessToken,
  spaceController.updateSpace.bind(spaceController),
);

export default router;
