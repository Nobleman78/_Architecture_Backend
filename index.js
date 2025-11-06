const express = require('express');
const cors = require('cors');
const app = express();
const port = process.env.PORT || 5000
require('dotenv').config();

// middleware
app.use(cors())
app.use(express.json())

// Static Admin Emails - Add your admin emails here
const ADMIN_EMAILS = [
    'someone2@gmail.com',
    'jesminchakma012@gmail.com',
    // Add more admin emails as needed 
    // Please add needed gmail
    
];

// Middleware to check if user is admin
const isAdmin = (req, res, next) => {
    const { email } = req.body;

    if (!email) {
        return res.status(400).json({ message: 'Email is required' });
    }

    if (!ADMIN_EMAILS.includes(email.toLowerCase())) {
        return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    next();
};

// MongoDB Connect
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const uri = `mongodb+srv://${process.env.USER_NAME}:${process.env.USER_PASSWORD}@cluster0.oyt4s.mongodb.net/?appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});

async function run() {
    try {
        const portfolioCollection = client.db('Architecture').collection('Portfolio')
        const projectsCollection = client.db('Architecture').collection('Projects')
        const userCollection = client.db('Architecture').collection('Users')


        // Get all users
        app.get('/users', async (req, res) => {
            try {
                const result = await userCollection.find().toArray();
                res.send(result);
            } catch (error) {
                console.error('Error fetching users:', error);
                res.status(500).json({ message: 'Failed to fetch users', error: error.message });
            }
        });

        // Get single user by email
        app.get('/users/:email', async (req, res) => {
            try {
                const email = req.params.email;
                const result = await userCollection.findOne({ email: email });

                if (!result) {
                    return res.status(404).json({ message: 'User not found' });
                }

                res.send(result);
            } catch (error) {
                console.error('Error fetching user:', error);
                res.status(500).json({ message: 'Failed to fetch user', error: error.message });
            }
        });

        // Check if user is admin
        app.get('/users/admin/:email', async (req, res) => {
            try {
                const email = req.params.email;
                const isAdminUser = ADMIN_EMAILS.includes(email.toLowerCase());
                res.send({ admin: isAdminUser });
            } catch (error) {
                console.error('Error checking admin status:', error);
                res.status(500).json({ message: 'Failed to check admin status', error: error.message });
            }
        });

        // Post/Create user (called after Firebase registration)
        app.post('/users', async (req, res) => {
            try {
                const user = req.body;

                if (!user || !user.email) {
                    return res.status(400).json({ message: 'User email is required' });
                }

                // Check if user already exists
                const existingUser = await userCollection.findOne({ email: user.email });

                if (existingUser) {
                    return res.status(200).json({
                        message: 'User already exists',
                        user: existingUser
                    });
                }

                // Add timestamp and admin status
                const newUser = {
                    ...user,
                    createdAt: new Date(),
                    role: ADMIN_EMAILS.includes(user.email.toLowerCase()) ? 'admin' : 'user'
                };

                const result = await userCollection.insertOne(newUser);
                res.status(201).json({
                    message: 'User created successfully',
                    insertedId: result.insertedId,
                });
            } catch (error) {
                console.error('Error creating user:', error);
                res.status(500).json({ message: 'Failed to create user', error: error.message });
            }
        });

        // Update user
        app.patch('/users/:email', async (req, res) => {
            try {
                const email = req.params.email;
                const updateData = req.body;

                // Remove email from update data to prevent changing it
                delete updateData.email;
                delete updateData._id;

                const result = await userCollection.updateOne(
                    { email: email },
                    { $set: { ...updateData, updatedAt: new Date() } }
                );

                if (result.matchedCount === 0) {
                    return res.status(404).json({ message: 'User not found' });
                }

                res.send({ message: 'User updated successfully', result });
            } catch (error) {
                console.error('Error updating user:', error);
                res.status(500).json({ message: 'Failed to update user', error: error.message });
            }
        });

        // ==================== PORTFOLIO ROUTES ====================

        //Get Portfolio
        app.get('/portfolio', async (req, res) => {
            try {
                const result = await portfolioCollection.find().toArray()
                res.send(result)
            } catch (error) {
                console.error('Error fetching portfolio:', error);
                res.status(500).json({ message: 'Failed to fetch portfolio', error: error.message });
            }
        })

        // Post Portfolio (Admin only)
        app.post('/portfolio', isAdmin, async (req, res) => {
            try {
                const data = req.body;
                // Remove email field from data before saving
                delete data.email;

                if (!data) {
                    return res.status(400).json({ message: 'Request body is empty' });
                }

                const result = await portfolioCollection.insertOne({
                    ...data,
                    createdAt: new Date()
                });

                res.status(201).json({
                    message: 'Portfolio created successfully',
                    insertedId: result.insertedId,
                });
            } catch (error) {
                console.error('Error inserting portfolio:', error);
                res.status(500).json({ message: 'Failed to create portfolio', error: error.message });
            }
        });

        // Delete Portfolio (Admin only)
        app.delete('/portfolio/:id', isAdmin, async (req, res) => {
            try {
                const id = req.params.id;
                const project = await portfolioCollection.findOne({ _id: new ObjectId(id) })

                if (!project) {
                    return res.status(404).send({ message: 'Portfolio Not Found' })
                }

                const result = await portfolioCollection.deleteOne({ _id: new ObjectId(id) })
                res.send(result);
            } catch (error) {
                console.error('Error deleting portfolio:', error);
                res.status(500).json({ message: 'Failed to delete portfolio', error: error.message });
            }
        });

        // ==================== PROJECT ROUTES ====================

        // Get Projects with optional status filter
        app.get('/projects', async (req, res) => {
            try {
                const { status } = req.query;
                let query = {};

                if (status && (status === 'ongoing' || status === 'handover')) {
                    query.status = status;
                }

                const result = await projectsCollection.find(query).toArray();
                res.send(result);
            } catch (error) {
                console.error('Error fetching projects:', error);
                res.status(500).json({ message: 'Failed to fetch projects', error: error.message });
            }
        });

        // Project Post Method (Admin only)
        app.post('/projects', isAdmin, async (req, res) => {
            try {
                const data = req.body;
                // Remove email field from data before saving
                delete data.email;

                if (!data) {
                    return res.status(400).json({ message: 'Request body is empty' });
                }

                const result = await projectsCollection.insertOne({
                    ...data,
                    createdAt: new Date()
                });

                res.status(201).json({
                    message: 'Project created successfully',
                    insertedId: result.insertedId,
                });
            } catch (error) {
                console.error('Error inserting project:', error);
                res.status(500).json({ message: 'Failed to create project', error: error.message });
            }
        });

        // Get Single Project by slug
        app.get('/projects/slug/:slug', async (req, res) => {
            try {
                const slug = req.params.slug;
                const result = await projectsCollection.findOne({ slug: slug });

                if (!result) {
                    return res.status(404).json({ message: 'Project not found' });
                }

                res.send(result);
            } catch (error) {
                console.error('Error fetching project:', error);
                res.status(500).json({ message: 'Failed to fetch project', error: error.message });
            }
        });

        // Project delete (Admin only)
        app.delete('/projects/:id', isAdmin, async (req, res) => {
            try {
                const id = req.params.id;
                const project = await projectsCollection.findOne({ _id: new ObjectId(id) })

                if (!project) {
                    return res.status(404).send({ message: 'Project Not Found' })
                }

                const result = await projectsCollection.deleteOne({ _id: new ObjectId(id) })
                res.send(result);
            } catch (error) {
                console.error('Error deleting project:', error);
                res.status(500).json({ message: 'Failed to delete project', error: error.message });
            }
        });

        console.log("MongoDB Connected Successfully.");
    } catch (error) {
        console.error('MongoDB Connection Failed:', error);
    }
}
run().catch(console.dir);

app.get('/', (req, res) => {
    res.send('Hello from architecture backend')
})

app.listen(port, () => {
    console.log(`Architecture Server running on port ${port}`);
});