import { type Request, type Response } from "express";
import ApiResponse from "../lib/apiResponseHandler.js";
import { type User } from "../generated/prisma/client.js";
import ApiError from "../lib/apiErrorHandler.js";
import { prisma } from "../config/db.config.js";

interface CreateSpaceRequestBody {
  name: string;
  description?: string;
  owner: User;
}

interface CreateSpaceResponseBody {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  createdAt: Date;
}

class SpaceController {
  public async createSpace(
    req: Request<
      {},
      ApiResponse<CreateSpaceResponseBody | null>,
      CreateSpaceRequestBody
    >,
    res: Response<ApiResponse<CreateSpaceResponseBody | null>>,
  ) {
    try {
      const { name, description, owner } = req.body;
      const newSpace = await prisma.space.create({
        data: {
          name,
          description: description ?? null,
          ownerId: owner.id,
        },
      });

      return res.status(201).json(
        new ApiResponse(
          201,
          {
            id: newSpace.id,
            name: newSpace.name,
            description: newSpace.description ?? null,
            ownerId: newSpace.ownerId,
            createdAt: newSpace.createdAt,
          },
          "Space created successfully",
        ),
      );
    } catch (error) {
      if (error instanceof ApiError) {
        return res
          .status(error.statusCode)
          .json(
            new ApiResponse(
              error.statusCode,
              null,
              error.message,
              error.errors,
            ),
          );
      }
      return res
        .status(500)
        .json(
          new ApiResponse(
            500,
            null,
            "An error occurred while creating the space.",
            error instanceof Error ? [error.message] : [String(error)],
          ),
        );
    }
  }

  public async getSpace(
    req: Request,
    res: Response<ApiResponse<CreateSpaceResponseBody | null>>,
  ) {
    try {
      const { id } = req.query;
      const space = await prisma.space.findUnique({
        where: { id: String(id) },
      });

      if (!space) {
        throw new ApiError(404, "Space not found.");
      }
      return res.status(200).json(
        new ApiResponse(
          200,
          {
            id: space.id,
            name: space.name,
            description: space.description ?? null,
            ownerId: space.ownerId,
            createdAt: space.createdAt,
          },
          "Space fetched successfully",
        ),
      );
    } catch (error) {
      if (error instanceof ApiError) {
        return res
          .status(error.statusCode)
          .json(
            new ApiResponse(
              error.statusCode,
              null,
              error.message,
              error.errors,
            ),
          );
      }
      return res
        .status(500)
        .json(
          new ApiResponse(
            500,
            null,
            "An error occurred while fetching the space.",
            error instanceof Error ? [error.message] : [String(error)],
          ),
        );
    }
  }

  public async getAllSpaces(
    req: Request,
    res: Response<ApiResponse<CreateSpaceResponseBody[] | null>>,
  ) {
    try {
      const spaces = await prisma.space.findMany();

      if (!spaces || spaces.length === 0) {
        throw new ApiError(404, "No spaces found.");
      }

      return res
        .status(200)
        .json(new ApiResponse(200, spaces, "Spaces fetched successfully"));
    } catch (error) {
      if (error instanceof ApiError) {
        return res
          .status(error.statusCode)
          .json(
            new ApiResponse(
              error.statusCode,
              null,
              error.message,
              error.errors,
            ),
          );
      }
      return res
        .status(500)
        .json(
          new ApiResponse(
            500,
            null,
            "An error occurred while fetching the spaces.",
            error instanceof Error ? [error.message] : [String(error)],
          ),
        );
    }
  }

  public async deleteSpace(req: Request, res: Response<ApiResponse<null>>) {
    try {
      const { id } = req.query;
      const space = await prisma.space.findUnique({
        where: { id: String(id) },
      });
      return res
        .status(200)
        .json(new ApiResponse(200, null, "Space deleted successfully"));
    } catch (error) {
      if (error instanceof ApiError) {
        return res
          .status(error.statusCode)
          .json(
            new ApiResponse(
              error.statusCode,
              null,
              error.message,
              error.errors,
            ),
          );
      }
      return res
        .status(500)
        .json(
          new ApiResponse(
            500,
            null,
            "An error occurred while deleting the space.",
            error instanceof Error ? [error.message] : [String(error)],
          ),
        );
    }
  }

  public async updateSpace(
    req: Request,
    res: Response<ApiResponse<CreateSpaceResponseBody | null>>,
  ) {
    try {
      const { id, name, description } = req.body;
      const space = await prisma.space.findUnique({
        where: { id: String(id) },
      });
      if (!space) {
        throw new ApiError(404, "Space not found.");
      }
      await prisma.space.update({
        where: { id: String(id) },
        data: {
          name: name ?? space.name,
          description: description ?? space.description,
        },
      });
      return res.status(200).json(
        new ApiResponse(
          200,
          {
            id: space.id,
            name: name ?? space.name,
            description: description ?? space.description,
            ownerId: space.ownerId,
            createdAt: space.createdAt,
          },
          "Space updated successfully",
        ),
      );
    } catch (error) {
      if (error instanceof ApiError) {
        return res
          .status(error.statusCode)
          .json(
            new ApiResponse(
              error.statusCode,
              null,
              error.message,
              error.errors,
            ),
          );
      }
      return res
        .status(500)
        .json(
          new ApiResponse(
            500,
            null,
            "An error occurred while updating the space.",
            error instanceof Error ? [error.message] : [String(error)],
          ),
        );
    }
  }
}

export default SpaceController;
