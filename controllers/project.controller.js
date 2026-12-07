
import projectModel from '../models/project.model.js';
import * as projectService from '../services/project.service.js';
import userModel, { normalizeUserCode, PUBLIC_FIELDS } from '../models/user.model.js';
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
        const loggedInUser = await userModel.findById(req.user._id);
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

        const loggedInUser = await userModel.findById(req.user._id)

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

        const loggedInUser = await userModel.findById(req.user._id)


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

        const loggedInUser = await userModel.findById(req.user._id);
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

        const me = await userModel.findById(req.user._id);
        const project = await projectModel.findOne({ _id: projectId, users: me._id });
        if (!project) return res.status(403).json({ error: 'You are not a member of this project' });

        const other = await userModel.findOne({ userCode: code });
        if (!other) return res.status(404).json({ error: `No one has the ID ${code}. Check it and try again.` });
        if (project.users.some(id => String(id) === String(other._id))) {
            return res.status(409).json({ error: `${other.name || other.email} is already in this project.` });
        }

        project.users.push(other._id);
        await project.save();
        await project.populate('users', PUBLIC_FIELDS);

        return res.status(200).json({ project, added: other.toPublic() });
    } catch (err) {
        console.log(err);
        res.status(400).json({ error: err.message });
    }
}


// ---------- Rename / delete / leave ----------
const ownerIdOf = (project) => String(project.owner || project.users[ 0 ] || '');

async function loadMemberProject(req, res) {
    const { projectId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
        res.status(400).json({ error: 'Invalid projectId' });
        return null;
    }
    const project = await projectModel.findOne({ _id: projectId, users: req.user._id });
    if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return null;
    }
    return project;
}

export const renameProject = async (req, res) => {
    try {
        const project = await loadMemberProject(req, res);
        if (!project) return;
        if (ownerIdOf(project) !== String(req.user._id)) {
            return res.status(403).json({ error: 'Only the person who created this project can rename it.' });
        }
        const name = String(req.body.name || '').trim().toLowerCase();
        if (name.length < 1 || name.length > 50) {
            return res.status(400).json({ error: 'Enter a project name up to 50 characters.' });
        }
        if (name === project.name) return res.json({ project });
        if (await projectModel.exists({ name, _id: { $ne: project._id } })) {
            return res.status(409).json({ error: `The name “${name}” is taken. Try another.` });
        }
        project.name = name;
        await project.save();
        await project.populate('users', PUBLIC_FIELDS);
        res.json({ project });
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ error: 'That project name is taken. Try another.' });
        console.log(err);
        res.status(400).json({ error: err.message });
    }
};

export const deleteProject = async (req, res) => {
    try {
        const project = await loadMemberProject(req, res);
        if (!project) return;
        if (ownerIdOf(project) !== String(req.user._id)) {
            return res.status(403).json({ error: 'Only the person who created this project can delete it. You can leave it instead.' });
        }
        await messageModel.deleteMany({ project: project._id });
        await project.deleteOne();
        res.json({ deleted: String(project._id) });
    } catch (err) {
        console.log(err);
        res.status(400).json({ error: err.message });
    }
};

export const leaveProject = async (req, res) => {
    try {
        const project = await loadMemberProject(req, res);
        if (!project) return;
        project.users = project.users.filter(id => String(id) !== String(req.user._id));
        if (project.users.length === 0) {
            await messageModel.deleteMany({ project: project._id });
            await project.deleteOne();
            return res.json({ left: String(project._id), deleted: true });
        }
        if (ownerIdOf(project) === String(req.user._id) || !project.owner) {
            project.owner = project.users[ 0 ]; // hand the project to the next member
        }
        await project.save();
        res.json({ left: String(project._id) });
    } catch (err) {
        console.log(err);
        res.status(400).json({ error: err.message });
    }
};
