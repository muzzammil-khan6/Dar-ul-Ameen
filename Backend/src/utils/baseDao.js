function applyQueryOptions(query, options = {}) {
  if (options.select) query = query.select(options.select);
  if (options.populate) {
    if (Array.isArray(options.populate)) {
      for (const pop of options.populate) {
        if (Array.isArray(pop)) {
          query = query.populate(...pop);
        } else {
          query = query.populate(pop);
        }
      }
    } else {
      query = query.populate(options.populate);
    }
  }
  if (options.sort) query = query.sort(options.sort);
  if (options.skip !== undefined) query = query.skip(options.skip);
  if (options.limit !== undefined) query = query.limit(options.limit);
  if (options.lean) query = query.lean();
  return query;
}

function createBaseDao(Model) {
  return {
    create(data) {
      return Model.create(data);
    },

    insertMany(docs) {
      return Model.insertMany(docs);
    },

    findById(id, options = {}) {
      const query = applyQueryOptions(Model.findById(id), options);
      return query.exec();
    },

    findOne(filter = {}, options = {}) {
      const query = applyQueryOptions(Model.findOne(filter), options);
      return query.exec();
    },

    findAll(filter = {}, options = {}) {
      const query = applyQueryOptions(Model.find(filter), options);
      return query.exec();
    },

    updateById(id, update, options = { returnDocument: "after" }) {
      const query = applyQueryOptions(
        Model.findByIdAndUpdate(id, update, options),
        options,
      );
      return query.exec();
    },

    findOneAndUpdate(filter, update, options = { returnDocument: "after" }) {
      return Model.findOneAndUpdate(filter, update, options).exec();
    },

    updateOne(filter, update) {
      return Model.updateOne(filter, update).exec();
    },

    updateMany(filter, update) {
      return Model.updateMany(filter, update).exec();
    },

    deleteById(id) {
      return Model.findByIdAndDelete(id).exec();
    },

    deleteMany(filter) {
      return Model.deleteMany(filter).exec();
    },

    countDocuments(filter = {}) {
      return Model.countDocuments(filter).exec();
    },

    distinct(field, filter = {}) {
      return Model.distinct(field, filter).exec();
    },

    aggregate(pipeline) {
      return Model.aggregate(pipeline).exec();
    },

    save(doc) {
      return doc.save();
    },
  };
}

module.exports = createBaseDao;
