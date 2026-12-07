
import projectModel from '../models/project.model.js';
import * as projectService from '../services/project.service.js';
import userModel, { normalizeUserCode } from '../models/user.model.js';
import { validationResult } from 'express-validator';
import messageModel from '../models/message.model.js';
import mongoose from 'mongoose';


export const createProject = async (req, res) => {

    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    try {

        const { name } = req.body;
        const loggedInUser = await userModel.findOne({ email: req.user.email });
        const userId = loggedInUser._id;

        const newProject = await projectService.createProject({ name, userId });

        res.status(201).json(newProject);

    } catch (err) {
        console.log(err);
        res.status(400).send(err.message);
    }



}

export const getAllProject = async (req, res) => {
    try {

        const loggedInUser = await userModel.findOne({
            email: req.user.email
        })

        const allUserProjects = await projectService.getAllProjectByUserId({
            userId: loggedInUser._id
        })

        return res.status(200).json({
            projects: allUserProjects
        })

    } catch (err) {
        console.log(err)
        res.status(400).json({ error: err.message })
    }
}

export const addUserToProject = async (req, res) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    try {

        const { projectId, users } = req.body

        const loggedInUser = await userModel.findOne({
            email: req.user.email
        })


        const project = await projectService.addUsersToProject({
            projectId,
            users,
            userId: loggedInUser._id
        })

        return res.status(200).json({
            project,
        })

    } catch (err) {
        console.log(err)
        res.status(400).json({ error: err.message })
    }


}

export const getProjectById = async (req, res) => {

    const { projectId } = req.params;

    try {

        const project = await projectService.getProjectById({ projectId });

        return res.status(200).json({
            project
        })

    } catch (err) {
        console.log(err)
        res.status(400).json({ error: err.message })
    }

}

export const updateFileTree = async (req, res) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    try {

        const { projectId, fileTree } = req.body;

        const project = await projectService.updateFileTree({
            projectId,
            fileTree
        })

        return res.status(200).json({
            project
        })

    } catch (err) {
        console.log(err)
        res.status(400).json({ error: err.message })
    }

}

export const getProjectMessages = async (req, res) => {
    try {
        const { projectId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(projectId)) {
            return res.status(400).json({ error: 'Invalid projectId' });
        }

        const loggedInUser = await userModel.findOne({ email: req.user.email });
        const project = await projectModel.findOne({ _id: projectId, users: loggedInUser._id });
        if (!project) {
            return res.status(403).json({ error: 'You are not a member of this project' });
        }

        const messages = await messageModel
            .find({ project: projectId })
            .sort({ createdAt: 1 })
            .limit(500)
            .lean();

        return res.status(200).json({ messages });
    } catch (err) {
        console.log(err);
        res.status(400).json({ error: err.message });
    }
}


// Add a collaborator by their ChatSphere ID (CS-XXXXXX)
export const addUserByCode = async (req, res) => {
    try {
        const { projectId } = req.body;
        const code = normalizeUserCode(req.body.code);
        if (!code) {
            return res.status(400).json({ error: 'That doesn’t look like a ChatSphere ID. IDs look like CS-7K4Q9P.' });
        }
        if (!mongoose.Types.ObjectId.isValid(projectId)) {
            return res.status(400).json({ error: 'Invalid projectId' });
        }

        const me = await userModel.findOne({ email: req.user.email });
        const project = await projectModel.findOne({ _id: projectId, users: me._id });
        if (!project) return res.status(403).json({ error: 'You are not a member of this project' });

        const other = await userModel.findOne({ userCode: code });
        if (!other) return res.status(404).json({ error: `No one has the ID ${code}. Check it and try again.` });
        if (project.users.some(id => String(id) === String(other._id))) {
            return res.status(409).json({ error: `${other.email} is already in this project.` });
        }

        project.users.push(other._id);
        await project.save();
        await project.populate('users', 'email userCode');

        return res.status(200).json({ project, added: { _id: other._id, email: other.email } });
    } catch (err) {
        console.log(err);
        res.status(400).json({ error: err.message });
    }
}
