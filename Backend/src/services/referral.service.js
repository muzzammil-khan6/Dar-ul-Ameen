const friendshipModel = require("../models/friendship.model");
const inviteModel = require("../models/invite.model");
const { getIO } = require("./socket.service");

const handleUserReferral = async (inviterUser, newUser, incomingRef) => {
  if (!inviterUser) return;

  try {
    const inviteDoc = await inviteModel.findOne({
      inviter: inviterUser._id,
      $or: [{ invitedEmail: newUser.email }, { inviteCode: incomingRef }],
    });

    if (inviteDoc) {
      inviteDoc.status = "joined";
      inviteDoc.joinedUser = newUser._id;
      inviteDoc.joinedAt = new Date();
      await inviteDao.save(inviteDoc);
    } else {
      await inviteModel.create({
        inviter: inviterUser._id,
        invitedEmail: newUser.email,
        invitedName: newUser.fullName,
        inviteCode: incomingRef,
        status: "joined",
        joinedUser: newUser._id,
        joinedAt: new Date(),
      });
    }

    await friendshipModel.findOneAndUpdate(
      {
        $or: [
          { requester: inviterUser._id, recipient: newUser._id },
          { requester: newUser._id, recipient: inviterUser._id },
        ],
      },
      {
        requester: inviterUser._id,
        recipient: newUser._id,
        status: "accepted",
      },
      { upsert: true, returnDocument: "after" },
    );

    const io = getIO();
    if (io) {
      io.to(`user_${inviterUser._id}`).emit("notification", {
        type: "friend_joined",
        title: "Your Friend Joined!",
        message: `Your friend ${newUser.fullName} joined using your invite link!`,
        joinedUser: {
          id: newUser._id,
          fullName: newUser.fullName,
          picture: newUser.picture,
        },
      });
    }
  } catch (refErr) {
    console.error("Error processing referral on register:", refErr.message);
  }
};

module.exports = handleUserReferral;
